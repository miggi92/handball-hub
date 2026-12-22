import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GameAnalyzer, GameInsights, GameReport, LeagueMapper, LeagueRanks, ReportParser, TeamSeasonAnalyzer, type TeamSeason } from '../shared'

const text = readFileSync(new URL('./fixtures/report.txt', import.meta.url), 'utf8')
const teams = { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' }
const report = ReportParser.parse(text, teams)!

describe('Spiel: weitere Kennzahlen', () => {
  const a = GameAnalyzer.analyze(report, teams)
  test('erstes Tor, Torflaute, Strafen je Phase', () => {
    expect(a.firstGoal).toBe('guest')
    expect(a.home.longestDrought).toEqual({ seconds: 1440, from: 1260, to: 2700 })
    expect(a.guest.longestDrought).toEqual({ seconds: 1800, from: 300, to: 2100 })
    expect(a.guest.penaltySegments).toEqual([0, 1, 0, 0, 1, 0])
  })
  test('Bewertung und Vergleich', () => {
    const texts = GameInsights.for(a, 'home').map((i) => i.text)
    expect(texts).toContain('Längste Torflaute: 24 Minuten (21\'–45\')')
    const rows = GameReport.compare(a, 'guest')
    expect(rows.find((r) => r.label === 'Längste Torflaute')).toEqual({ label: 'Längste Torflaute', own: '30:00 min', opp: '24:00 min' })
    expect(rows.find((r) => r.label === 'Erstes Tor')).toEqual({ label: 'Erstes Tor', own: 'ja', opp: '–' })
  })
})

describe('Saison: weitere Kennzahlen', () => {
  const a = GameAnalyzer.analyze(report, teams)
  const g = (id: string, sGID: string | number, date: string, home: string, guest: string, hg: string, gg: string, h1: string, g1: string) =>
    LeagueMapper.game({
      gID: id, sGID, gNo: id, gDate: date, gWDay: 'So', gTime: '17:00', gHomeTeam: home, gGuestTeam: guest,
      gHomeGoals: hg, gGuestGoals: gg, gHomeGoals_1: h1, gGuestGoals_1: g1, gGymnasiumName: 'Halle', gGymnasiumTown: 'Ort',
    })
  const games = [
    g('1', '99', '20.09.26', 'TV Musterstadt', 'SU Beispielh. 2', '6', '5', '3', '3'), // knapp, mit Bericht
    g('2', 0, '27.09.26', 'SU Beispielh. 2', 'HC Dritte', '30', '20', '12', '13'), // deutlich, zur Pause hinten
  ]
  const s = TeamSeasonAnalyzer.analyze('SU Beispielh. 2', games, new Map([['99', report]]))
  test('knappe Spiele, Halbzeit, Heim/Auswärts', () => {
    expect(s.more!.close).toEqual({ won: 0, draw: 0, lost: 1 })
    expect(s.more!.clear).toEqual({ won: 1, draw: 0, lost: 0 })
    expect(s.more!.atHalftime).toEqual({ leading: { won: 0, draw: 0, lost: 0 }, level: { won: 0, draw: 0, lost: 1 }, trailing: { won: 1, draw: 0, lost: 0 } })
    expect(s.more!.home).toEqual({ played: 1, goalsFor: 30, goalsAgainst: 20 })
    expect(s.more!.away).toEqual({ played: 1, goalsFor: 5, goalsAgainst: 6 })
  })
  test('erstes Tor, Flaute, Strafen, Torschützen', () => {
    expect(s.more!.scoredFirst).toEqual({ won: 0, draw: 0, lost: 1 })
    expect(s.more!.withEvents).toBe(1)
    expect(s.more!.droughtAvg).toBe(1800)
    expect(s.more!.droughtMax).toMatchObject({ seconds: 1800, opponent: 'TV Musterstadt' })
    expect(s.more!.penaltySegments).toEqual([0, 1, 0, 0, 1, 0])
    expect(s.more!.scorersAvg).toBeGreaterThan(0)
    expect(s.more!.bestRun).toMatchObject({ goals: a.guest.bestRun!.goals, opponent: 'TV Musterstadt' })
    expect(s.more!.spectators).toEqual({ total: report.spectators, games: 1 })
  })
  test('Form der Spieler:innen', () => {
    expect(s.players[0]!.recent).toEqual([3])
  })
})

describe('Liga-Vergleich', () => {
  const team = (name: string, gf: number, ga: number): TeamSeason =>
    ({ team: name, played: 2, goalsFor: gf, goalsAgainst: ga, halftimeFor: gf / 2, halftimeAgainst: ga / 2, sevenMGoals: 3, sevenMAttempts: 4, withReport: 2, twoMin: 4, goalsPowerplay: 2, segmentsAgainst: [0, 0, 0, 0, 0, 4] }) as TeamSeason
  const all = { A: team('A', 60, 40), B: team('B', 50, 50), C: team('C', 40, 60), D: team('D', 44, 30), E: { ...team('E', 0, 0), played: 0 } }
  test('Platz und Durchschnitt', () => {
    const r = LeagueRanks.of('D', all)
    const goals = r.find((x) => x.key === 'goalsFor')!
    expect(goals).toMatchObject({ value: 22, rank: 3, of: 4, avg: 24.3 })
    expect(r.find((x) => x.key === 'goalsAgainst')).toMatchObject({ value: 15, rank: 1 })
    const { top, bottom } = LeagueRanks.extremes(r)
    expect(top.map((x) => x.key)).toContain('goalsAgainst')
    expect(bottom.map((x) => x.key)).not.toContain('goalsAgainst')
  })
})
