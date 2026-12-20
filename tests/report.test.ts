import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { GameAnalyzer, GameReport, LeagueMapper, OpponentReport, ReportParser, TeamSeasonAnalyzer, type PlayerMeta } from '../shared'

const text = readFileSync(new URL('./fixtures/report.txt', import.meta.url), 'utf8')
const base = {
  gID: '1', sGID: '99', gNo: '100001', gDate: '20.09.26', gWDay: 'So', gTime: '17:00',
  gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2', gHomeGoals: '6', gGuestGoals: '5',
  gHomeGoals_1: '3', gGuestGoals_1: '3', gGymnasiumName: 'Musterhalle', gGymnasiumTown: 'Musterstadt',
}
const rematch = { ...base, gID: '2', sGID: 0, gDate: '24.01.27', gHomeTeam: 'SU Beispielh. 2', gGuestTeam: 'TV Musterstadt', gHomeGoals: ' ', gGuestGoals: ' ', gHomeGoals_1: ' ', gGuestGoals_1: ' ' }
const games = [LeagueMapper.game(base), LeagueMapper.game(rematch)]
const reports = new Map([['99', ReportParser.parse(text, { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' })!]])
const own = TeamSeasonAnalyzer.analyze('SU Beispielh. 2', games, reports)
const opp = TeamSeasonAnalyzer.analyze('TV Musterstadt', games, reports)
const meta = new Map<string, PlayerMeta>([['anna beispiel', { position: 'RL', u21: true, throwingHand: 'links', notes: ' wirft gern hoch ' }]])

const model = OpponentReport.build({
  own: 'SU Beispielh. 2', opponent: 'TV Musterstadt', league: 'Testliga', ownSeason: own, oppSeason: opp,
  table: null, games, meta, today: '2026-12-19',
})

describe('OpponentReport', () => {
  test('Duelle: nächstes und gespielte', () => {
    expect(model.nextDuel).toMatchObject({ date: '2027-01-24', home: 'SU Beispielh. 2', score: null })
    expect(model.duels).toEqual([expect.objectContaining({ score: '6:5', venue: 'Musterhalle, Musterstadt' })])
  })
  test('Spieler mit Infos des Trainers', () => {
    const anna = model.players.find((p) => p.name === 'Anna Beispiel')!
    expect(anna).toMatchObject({ position: 'RL', tags: ['U21', 'Linkshand'], goals: 4, sevenM: '2/3', notes: 'wirft gern hoch' })
    expect(model.positions[0]).toMatchObject({ position: 'RL', goals: 4 })
  })
  test('Auf einen Blick', () => {
    expect(model.keyPoints[0]).toMatch(/^Bilanz 1-0-0/)
    expect(model.keyPoints.some((k) => k.startsWith('Gefährlichste Werfer:innen: Anna Beispiel (#7, RL, 4 Tore)'))).toBe(true)
    expect(model.keyPoints.some((k) => k.startsWith('7m: Quote 67 %'))).toBe(true)
    expect(model.keyPoints.at(-1)).toBe('Linkshänder:innen: Anna Beispiel.')
  })
  test('Vergleich nur mit eigener Saison', () => {
    expect(model.metrics.length).toBeGreaterThan(5)
    const alone = OpponentReport.build({ own: 'X', opponent: 'TV Musterstadt', league: '', ownSeason: null, oppSeason: opp, table: null, games, meta, today: '2026-12-19' })
    expect(alone.metrics).toEqual([])
    expect(alone.race.opp).toHaveLength(1)
  })
  test('Dateiname', () => {
    expect(OpponentReport.fileName({ opponent: 'TSV Großgartach/Ä 2', created: '2026-12-19' })).toBe('Gegneranalyse_TSV-Grossgartach-A-2_2026-12-19.pdf')
  })
})

describe('GameReport', () => {
  const report = reports.get('99')!
  const analysis = GameAnalyzer.analyze(report, { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' })
  const metaOf = (team: string) => (team === 'TV Musterstadt' ? meta : new Map<string, PlayerMeta>())
  const m = GameReport.build({ game: games[0]!, league: 'Testliga', own: 'SU Beispielh. 2', analysis, spectators: 80, meta: metaOf, note: { rating: 4, notes: ' Abwehr gut ' }, today: '2026-12-20' })

  test('Kopf und Sicht der eigenen Mannschaft', () => {
    expect(m).toMatchObject({ score: '6:5', halftime: '3:3', side: 'guest', own: 'SU Beispielh. 2', opp: 'TV Musterstadt', involved: true, spectators: 80, venue: 'Musterhalle, Musterstadt' })
    expect(m.teams.map((t) => t.name)).toEqual(['SU Beispielh. 2', 'TV Musterstadt'])
    expect(m.compare[0]).toEqual({ label: 'Feldtore', own: analysis.guest.fieldGoals, opp: analysis.home.fieldGoals })
  })
  test('Spieler mit Infos und Spielverlauf', () => {
    const anna = m.teams[1]!.players[0]!
    expect(anna).toMatchObject({ name: 'Anna Beispiel', position: 'RL', tags: ['U21', 'Linkshand'], goals: 4, sevenM: '2/3' })
    expect(m.flow.at(-1)?.diff).toBe(-1)
    expect(m.insights.length).toBeGreaterThan(0)
  })
  test('Notizen nur bei eigenem Spiel', () => {
    expect(m).toMatchObject({ rating: 4, notes: 'Abwehr gut' })
    const neutral = GameReport.build({ game: games[0]!, league: '', own: 'Andere', analysis, meta: metaOf, note: { rating: 4, notes: 'x' }, today: '2026-12-20' })
    expect(neutral).toMatchObject({ involved: false, side: 'home', rating: null, notes: null })
  })
  test('ohne Spielbericht', () => {
    const plain = GameReport.build({ game: games[0]!, league: '', own: 'SU Beispielh. 2', analysis: null, meta: metaOf, today: '2026-12-20' })
    expect(plain).toMatchObject({ hasReport: false, teams: [], flow: [], compare: [] })
  })
  test('Dateiname', () => {
    expect(GameReport.fileName({ date: '2026-09-20', home: 'TV Musterstadt', guest: 'SU Beispielh. 2' })).toBe('Spiel_2026-09-20_TV-Musterstadt_vs_SU-Beispielh-2.pdf')
  })
})
