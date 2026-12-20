import { describe, expect, test } from 'vitest'
import { ImageFit, LeagueMapper, ShotChartCatalog, ShotGeometry, ShotSheetConverter, ShotStats, type RecognizedSheet, type Shot } from '../shared'

const raw = { gID: '1', sGID: '9', gNo: '1', gDate: '11.10.26', gWDay: 'So', gTime: '16:45', gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2',
  gHomeGoals: '26', gGuestGoals: '19', gHomeGoals_1: '12', gGuestGoals_1: '10', gGymnasiumName: 'Halle', gGymnasiumTown: 'Ort' }
const g1 = LeagueMapper.game(raw)
const g2 = LeagueMapper.game({ ...raw, gID: '2', gDate: '15.11.26', gHomeTeam: 'SU Beispielh. 2', gGuestTeam: 'HC Anders' })
const future = LeagueMapper.game({ ...raw, gID: '3', gDate: '20.12.26', gHomeGoals: ' ', gGuestGoals: ' ', gHomeGoals_1: ' ', gGuestGoals_1: ' ' })
const games = [g1, g2, future]

describe('ImageFit', () => {
  test('verkleinert proportional, vergrößert nicht', () => {
    expect(ImageFit.maxSide({ width: 3000, height: 4000 }, 2000)).toEqual({ width: 1500, height: 2000 })
    expect(ImageFit.maxSide({ width: 800, height: 600 }, 2000)).toEqual({ width: 800, height: 600 })
    expect(ImageFit.contain({ width: 100, height: 50 }, { width: 400, height: 400 }, true)).toEqual({ width: 400, height: 200 })
    expect(ImageFit.contain({ width: 0, height: 50 }, { width: 400, height: 400 })).toEqual({ width: 0, height: 0 })
  })
})

describe('ShotChartCatalog', () => {
  const base = { notes: null, takenOn: null, createdAt: '2026-12-19T10:00:00Z' }
  test('sortiert nach Spieldatum und beschriftet', () => {
    const list = ShotChartCatalog.entries(
      [
        { ...base, id: 'a', gameId: '1' },
        { ...base, id: 'b', gameId: null, takenOn: '2026-11-01' },
        { ...base, id: 'c', gameId: '2' },
        { ...base, id: 'd', gameId: 'weg' }, // Spiel nicht (mehr) im Spielplan
      ],
      games,
    )
    expect(list.map((e) => e.chart.id)).toEqual(['d', 'c', 'b', 'a'])
    expect(list.find((e) => e.chart.id === 'a')).toMatchObject({ date: '2026-10-11', title: 'TV Musterstadt – SU Beispielh. 2 (26:19)' })
    expect(list.find((e) => e.chart.id === 'd')).toMatchObject({ game: null, date: '2026-12-19', title: 'Wurfbild' })
  })
  test('Spielauswahl: nur Spiele des Gegners bis heute', () => {
    expect(ShotChartCatalog.gameOptions(games, 'SU Beispielh. 2', '2026-12-19').map((g) => g.id)).toEqual(['2', '1'])
    expect(ShotChartCatalog.gameOptions(games, 'HC Anders', '2026-12-19').map((g) => g.id)).toEqual(['2'])
  })
})

const shot = (p: Partial<Shot>): Shot => ({ id: 'x', nr: '7', x: 0, y: 9, gx: 0.5, gy: 0.5, result: 'goal', sevenM: false, ...p })

describe('ShotGeometry', () => {
  test('Zonen aus Sicht des Angreifers', () => {
    expect(ShotGeometry.zone(shot({ x: -8, y: 2 }))).toBe('LA')
    expect(ShotGeometry.zone(shot({ x: 8, y: 2 }))).toBe('RA')
    expect(ShotGeometry.zone(shot({ x: 0, y: 6.5 }))).toBe('KM')
    expect(ShotGeometry.zone(shot({ x: -5, y: 9.5 }))).toBe('RL')
    expect(ShotGeometry.zone(shot({ x: 1, y: 10 }))).toBe('RM')
    expect(ShotGeometry.zone(shot({ x: 5, y: 9.5 }))).toBe('RR')
    expect(ShotGeometry.zone(shot({ sevenM: true }))).toBe('7m')
  })
  test('Torecken und vorbei', () => {
    expect(ShotGeometry.goalZone(shot({ gx: 0.1, gy: 0.9 }))).toBe('oben-links')
    expect(ShotGeometry.goalZone(shot({ gx: 0.9, gy: 0.1 }))).toBe('unten-rechts')
    expect(ShotGeometry.goalZone(shot({ gx: 1.2, gy: 0.5 }))).toBe('vorbei')
    expect(ShotGeometry.goalZone(shot({ gx: null, gy: null }))).toBeNull()
  })
  test('Torraum-Bogen: 6 m vor der Tormitte, an der Torlinie 7,5 m außen', () => {
    const arc = ShotGeometry.arc(6)
    expect(arc[0]).toEqual({ x: -7.5, y: 0 })
    expect(arc.at(-1)).toEqual({ x: 7.5, y: 0 })
    expect(Math.max(...arc.map((p) => p.y))).toBe(6)
    // 9-m-Linie wird an der Seitenlinie abgeschnitten
    expect(Math.min(...ShotGeometry.arc(9).map((p) => p.x))).toBeGreaterThanOrEqual(-10)
  })
})

describe('ShotStats', () => {
  const shots = [
    shot({ nr: '33', x: 0, y: 9, gx: 0.1, gy: 0.9 }),
    shot({ nr: '33', x: 1, y: 9.5, gx: 0.15, gy: 0.8 }),
    shot({ nr: '33', x: -1, y: 9, result: 'saved' }),
    shot({ nr: '8', x: -8, y: 2, result: 'miss', gx: 1.3 }),
    shot({ nr: '33', sevenM: true, x: 0, y: 7, gx: 0.9, gy: 0.1 }),
  ]
  test('je Spieler:in mit Hauptzone und Lieblingsecke', () => {
    const [p33, p8] = ShotStats.byPlayer(shots)
    expect(p33).toMatchObject({ nr: '33', shots: 4, goals: 3, quote: 75, mainZone: 'RM', mainCorner: 'oben-links', sevenM: { shots: 1, goals: 1 } })
    expect(p33!.zones.RM).toEqual({ shots: 3, goals: 2, quote: 67, open: 0 })
    expect(p8).toMatchObject({ nr: '8', shots: 1, goals: 0, quote: 0, mainZone: 'LA', mainCorner: null })
  })
  test('Nummer -> Name, bei doppelter Nummer die zuletzt gesehene', () => {
    const r = ShotStats.roster([
      { name: 'Anna Beispiel', numbers: ['7', '17'], lastSeen: '2026-10-01' },
      { name: 'Berta Muster', numbers: ['7'], lastSeen: '2026-11-01' },
    ])
    expect(r.get('7')).toBe('Berta Muster')
    expect(r.get('17')).toBe('Anna Beispiel')
  })
  test('offene Würfe zählen nicht in die Quote', () => {
    const t = ShotStats.tally([...shots, shot({ nr: '8', result: 'unknown' }), shot({ nr: '8', result: 'unknown' })])
    expect(t).toEqual({ shots: 7, goals: 3, quote: 60, open: 2 })
    expect(ShotStats.tally([shot({ result: 'unknown' })])).toEqual({ shots: 1, goals: 0, quote: null, open: 1 })
  })
  test('Treffer je Torecke', () => {
    expect(ShotStats.corners(shots)).toEqual({ 'oben-links': 2, 'unten-rechts': 1 })
  })
})

describe('ShotSheetConverter', () => {
  // Diagramm: Feld 200 px breit (= 20 m -> 10 px/m), Torlinie bei y=100, Tor 40×20 px
  const sheet: RecognizedSheet = {
    diagrams: [
      {
        nr: 'Nr. 33',
        court: { left: 0, right: 200, goal_line_y: 100 },
        goal: { left: 80, top: 80, right: 120, bottom: 100 },
        shots: [
          { from: { x: 100, y: 190 }, to: { x: 84, y: 82 }, mark: 'o' }, // Mitte 9 m, oben links, Tor
          { from: { x: 20, y: 120 }, to: { x: 140, y: 90 }, mark: 'x' }, // links außen, rechts vorbei
          { from: { x: 120, y: 190 }, to: { x: 110, y: 95 }, mark: 'x' }, // aufs Tor, kein Tor -> gehalten
        ],
      },
      { nr: '?', court: { left: 0, right: 200, goal_line_y: 100 }, goal: { left: 80, top: 80, right: 120, bottom: 100 }, shots: [{ from: { x: 1, y: 1 }, to: null, mark: 'x' }] },
    ],
    seven_meters: [{ nr: '07', goal: { left: 0, top: 0, right: 100, bottom: 50 }, shots: [{ to: { x: 90, y: 45 }, mark: 'o' }] }],
  }
  let n = 0
  const shots = ShotSheetConverter.convert(sheet, { goalMark: 'o', id: () => `s${++n}` })

  test('Pixel -> Meter und Torkoordinaten', () => {
    expect(shots).toHaveLength(4)
    expect(shots[0]).toEqual({ id: 's1', nr: '33', x: 0, y: 9, gx: 0.1, gy: 0.9, result: 'goal', sevenM: false })
    expect(shots[1]).toMatchObject({ x: -8, y: 2, gx: 1.5, result: 'miss' })
    expect(ShotGeometry.zone(shots[1]!)).toBe('LA')
    expect(shots[2]).toMatchObject({ result: 'saved' })
    expect(shots[3]).toMatchObject({ nr: '7', sevenM: true, x: 0, y: 7, gx: 0.9, gy: 0.1, result: 'goal' })
  })
  test('Zeichen-Konvention umkehrbar', () => {
    const swapped = ShotSheetConverter.convert(sheet, { goalMark: 'x', id: () => 'i' })
    expect(swapped.map((s) => s.result)).toEqual(['saved', 'goal', 'goal', 'saved'])
  })
  test('ohne Unterscheidung: Ergebnis offen, klar neben das Tor = vorbei', () => {
    const plain = ShotSheetConverter.convert(sheet, { goalMark: 'none', id: () => 'i' })
    expect(plain.map((s) => s.result)).toEqual(['unknown', 'miss', 'unknown', 'unknown'])
  })
})
