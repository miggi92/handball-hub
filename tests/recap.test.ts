import { describe, expect, test } from 'vitest'
import plz from '../shared/geo/plz.json'
import { SeasonRecap, SeasonTravel, TravelDistance, type Game, type SeasonPlayer, type TeamGameRow, type TeamSeason } from '../shared'

const distance = new TravelDistance(plz)
const game = (id: string, home: string, guest: string, postal: string, town: string) =>
  ({ id, date: '2026-11-22', home, guest, venue: { id: null, name: 'Halle', street: '', postal, town } }) as Game
const row = (g: Game, side: 'home' | 'guest') => ({ game: g, side, opponent: side === 'home' ? g.guest : g.home }) as TeamGameRow

const games = [
  game('1', 'SG Muster', 'TV A', '74211', 'Leingarten'),
  game('2', 'SG Muster', 'TV B', '74226', 'Nordheim'),
  game('3', 'SG Muster', 'TV C', '74226', 'Nordheim'),
  game('4', 'TV A', 'SG Muster', '74239', 'Hardthausen'),
  game('5', 'TV B', 'SG Muster', '00000', 'Unbekannt'),
]

describe('Gefahrene Kilometer', () => {
  test('Strecke: gleich in beide Richtungen, plausibel, unbekannte PLZ', () => {
    const km = distance.between('74211', '74239')!
    expect(km).toBeGreaterThan(28)
    expect(km).toBeLessThan(35)
    expect(distance.between('74239', '74211')).toBeCloseTo(km)
    expect(distance.between('74211', '74211')).toBe(0)
    expect(distance.between('74211', '00000')).toBeNull()
  })
  test('Startorte: häufigste Heimhalle zuerst', () => {
    expect(SeasonTravel.startPoints('SG Muster', games).map((v) => v.town)).toEqual(['Nordheim', 'Leingarten'])
  })
  test('nur Auswärtsspiele, hin und zurück, Unbekannte gezählt', () => {
    const t = SeasonTravel.summary([row(games[0]!, 'home'), row(games[3]!, 'guest'), row(games[4]!, 'guest')], '74211', distance)
    expect(t.trips.map((x) => x.town)).toEqual(['Hardthausen', 'Unbekannt'])
    expect(t.total).toBe(Math.round(distance.between('74211', '74239')! * 2))
    expect(t.unknown).toBe(1)
  })
  test('ohne Auswärtsspiel 0 km, ohne bekannte PLZ null', () => {
    expect(SeasonTravel.summary([row(games[0]!, 'home')], '74211', distance).total).toBe(0)
    expect(SeasonTravel.summary([row(games[4]!, 'guest')], '74211', distance).total).toBeNull()
  })
})

describe('Saison-Rückblick', () => {
  const s = {
    played: 3, won: 1, draw: 0, lost: 2, goalsFor: 70, goalsAgainst: 75, withReport: 3, disq: 0, warnings: 5, twoMin: 6,
    sevenMGoals: 9, sevenMAttempts: 12, sevenMGoalsAgainst: 7, sevenMAttemptsAgainst: 11,
    goalsPowerplay: 3, goalsShorthanded: 1, timeouts: 4,
    games: [
      { result: 'S', goalsFor: 30, goalsAgainst: 20, opponent: 'TV A' },
      { result: 'N', goalsFor: 20, goalsAgainst: 40, opponent: 'TV B' },
    ],
    players: [{ name: 'Emma Beispiel', goals: 4 }, { name: 'Fiona Muster', goals: 0 }],
    more: { bestRun: { goals: 6, opponent: 'TV A' }, droughtMax: { seconds: 610, opponent: 'TV B' }, spectators: { total: 120, games: 2 } },
  } as unknown as TeamSeason
  const value = (key: string, season = s, km: number | null = null) => SeasonRecap.lines(season, km).find((l) => l.key === key)?.value

  test('gehaltene 7m = Fehlwürfe des Gegners', () => {
    expect(value('sevenMSaved')).toBe('4')
    expect(value('sevenM')).toBe('9')
  })
  test('weitere Zahlen', () => {
    expect(value('goalsAvg')).toBe('23,3')
    expect(value('bestWin')).toBe('30:20 gegen TV A')
    expect(value('scorers')).toBe('1')
    expect(value('bestRun')).toBe('6 Tore am Stück')
    expect(value('drought')).toBe('10 Minuten')
    expect(value('spectators')).toBe('120 (Ø 60 pro Spiel)')
    expect(value('bestRun', { ...s, more: undefined })).toBeUndefined()
  })
  test('ohne Berichte keine Strafen/7m, ohne Strecke keine Kilometer', () => {
    expect(value('warnings', { ...s, withReport: 0 })).toBeUndefined()
    expect(value('km')).toBeUndefined()
    expect(value('km', s, 1234)).toBe('ca. 1.234')
  })
  test('Name nur bei eindeutig meisten 7m-Toren', () => {
    const p = (name: string, sevenMGoals: number) => ({ name, sevenMGoals }) as SeasonPlayer
    expect(SeasonRecap.topSevenM([p('Emma Beispiel', 2), p('Fiona Muster', 5)])).toBe('Fiona')
    expect(SeasonRecap.topSevenM([p('Emma Beispiel', 5), p('Fiona Muster', 5)])).toBeNull()
    expect(SeasonRecap.topSevenM([p('Emma Beispiel', 0)])).toBeNull()
  })
  test('Erklärungen getrennt, nur für Zahlen mit Hinweis', () => {
    const lines = SeasonRecap.lines(s).filter((l) => ['played', 'goals', 'warnings'].includes(l.key))
    expect(SeasonRecap.explanations(lines)).toBe('Tore: geworfen : kassiert\nGelbe Karten: inkl. Bank')
  })
  test('Text mit Überschrift', () => {
    expect(SeasonRecap.text('Hinrunde', SeasonRecap.lines(s).slice(0, 2))).toBe('Hinrunde\n\nSpiele: 3\nSiege: 1')
  })
})
