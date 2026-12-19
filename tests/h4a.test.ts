import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { ReportParser, GameAnalyzer, TeamSeasonAnalyzer, PositionStats, GameInsights, TeamNameMatcher, LeagueMapper } from '../shared'

const parseReport = ReportParser.parse.bind(ReportParser)

const text = readFileSync(new URL('./fixtures/report.txt', import.meta.url), 'utf8')
const teams = { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' }

describe('Spielbericht', () => {
  const r = parseReport(text, teams)!
  test('Kopfdaten', () => {
    expect(r.venue).toBe('Musterhalle in Musterstadt')
    expect(r.final).toEqual([6, 5])
    expect(r.halftime).toEqual([3, 3])
    expect(r.spectators).toBe(55)
  })
  test('Kader und Offizielle', () => {
    expect(r.home.players.map((p) => p.name)).toEqual(['Tina Torfrau', 'Anna Beispiel', 'Berta Muster', 'Clara von Test Machado'])
    expect(r.home.players[1]).toMatchObject({ nr: '7', goals: 4, sevenMAttempts: 3, sevenMGoals: 2 })
    expect(r.home.officials).toEqual([{ role: 'A', name: 'Paul Trainer' }])
    expect(r.guest.officials).toEqual([{ role: 'B', name: 'Lena Betreuerin' }])
  })
  test('Ereignisse mit Seite', () => {
    expect(r.events.every((e) => e.side)).toBe(true)
    expect(r.events.filter((e) => e.type === 'timeout')[0]).toMatchObject({ side: 'home', t: 420 })
    expect(r.events.find((e) => e.raw.includes('Offizieller'))).toMatchObject({ type: 'warning', side: 'home', nr: 'A' })
    expect(r.events.find((e) => e.type === 'disq')).toMatchObject({ side: 'guest', name: 'Emma Öztürk-Lang' })
  })
  test('ohne Kurznamen: Seite über Kader', () => {
    const r2 = parseReport(text)!
    expect(r2.events.every((e) => e.side)).toBe(true)
  })
})

describe('Spielanalyse', () => {
  const a = GameAnalyzer.analyze(parseReport(text, teams)!, teams)
  test('Tore und 7m', () => {
    expect(a.home.goals).toBe(6)
    expect(a.home.sevenMGoals).toBe(2)
    expect(a.home.sevenMAttempts).toBe(3)
    expect(a.home.players[0]).toMatchObject({ name: 'Anna Beispiel', goals: 4, fieldGoals: 2, warnings: 1 })
    expect(a.home.warnings).toBe(2) // inkl. Offizielle
  })
  test('Verlauf, Läufe, Führungswechsel', () => {
    expect(a.guest.bestRun).toMatchObject({ goals: 3 })
    expect(a.home.bestRun).toMatchObject({ goals: 3 }) // 3:5 -> 6:5
    expect(a.guest.maxLead).toBe(3)
    expect(a.leadChanges).toBe(1)
    expect(a.home.segments).toEqual([1, 1, 1, 0, 1, 2])
  })
  test('Über-/Unterzahl', () => {
    // 21:00 Heim trifft in Überzahl (Gast 2 Min ab 20:00)
    expect(a.home.goalsPowerplay).toBe(2) // 21:00 und 51:00 (Disq. 50:00)
    expect(a.guest.goalsPowerplay).toBe(1) // 41:00 (Heim 2 Min ab 40:10)
    expect(a.guest.concededShorthanded).toBe(2)
  })
  test('Auszeit-Wirkung', () => {
    expect(a.timeoutEffects[0]).toMatchObject({ side: 'home', before: [0, 2], after: [1, 0] })
  })
  test('Bewertung', () => {
    const texts = GameInsights.for(a, 'home').map((i) => i.text)
    expect(texts.some((t) => t.startsWith('7m: 2/3'))).toBe(true)
  })
  test('Tore nach Position', () => {
    const meta = new Map([['anna beispiel', { position: 'RL' as const }]])
    const byPos = PositionStats.compute(a.home.players, meta)
    expect(byPos[0]).toMatchObject({ position: 'RL', goals: 4 })
    expect(byPos.find((p) => p.position === 'unbekannt')?.goals).toBe(2)
  })
})

describe('Saison', () => {
  const raw = {
    gID: '1', sGID: '99', gNo: '100001', gDate: '20.09.26', gWDay: 'So', gTime: '17:00',
    gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2', gHomeGoals: '6', gGuestGoals: '5',
    gHomeGoals_1: '3', gGuestGoals_1: '3', gGymnasiumName: 'Musterhalle', gGymnasiumTown: 'Musterstadt',
  }
  const future = { ...raw, gID: '2', sGID: 0, gDate: '27.09.26', gHomeGoals: ' ', gGuestGoals: ' ' }
  const games = [LeagueMapper.game(raw), LeagueMapper.game(future)]
  test('Spiel normalisieren', () => {
    expect(games[0]).toMatchObject({ date: '2026-09-20', homeGoals: 6, reportId: '99' })
    expect(games[1]).toMatchObject({ homeGoals: null, reportId: null })
  })
  test('Aggregation', () => {
    const s = TeamSeasonAnalyzer.analyze('SU Beispielh. 2', games, new Map([['99', parseReport(text, teams)!]]))
    expect(s).toMatchObject({ played: 1, lost: 1, goalsFor: 5, goalsAgainst: 6, withReport: 1, twoMin: 1, disq: 1 })
    expect(s.players[0]).toMatchObject({ name: 'Dora Gast', goals: 3, games: 1 })
  })
})

describe('Teamnamen', () => {
  test('Kurz- und Langname', () => {
    expect(TeamNameMatcher.score('SU Neckarsulm 3', 'Sport-Union Neckarsulm 3')).toBeGreaterThan(0)
    expect(TeamNameMatcher.score('TSV Hardth.', 'TSV Hardthausen')).toBeGreaterThan(0)
    expect(TeamNameMatcher.score('HSG Heilbronn', 'HSG Heilbronn 2')).toBe(0)
    expect(TeamNameMatcher.score('TV Flein 2', 'TV 1895 Flein 2')).toBeGreaterThan(0)
  })
  test('Zuordnung', () => {
    const m = TeamNameMatcher.match(['HSG Heilbronn', 'HSG Heilbronn 2', 'Handballregion Bottwar SG 2'], ['HSG Heilbronn 2', 'HSG Heilbronn', 'Bottwar SG 2'])
    expect(m.get('HSG Heilbronn')).toBe('HSG Heilbronn')
    expect(m.get('HSG Heilbronn 2')).toBe('HSG Heilbronn 2')
    expect(m.get('Handballregion Bottwar SG 2')).toBe('Bottwar SG 2')
  })
})
