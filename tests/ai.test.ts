import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { AiFacts, GameAnalyzer, GameReport, GoalkeeperStats, LeagueMapper, LeagueRanks, LiveReport, OpponentReport, ReportParser, TeamSeasonAnalyzer, type Shot } from '../shared'

const text = readFileSync(new URL('./fixtures/report.txt', import.meta.url), 'utf8')
const teams = { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' }
const report = ReportParser.parse(text, teams)!
const raw = {
  gID: '1', sGID: '99', gNo: '100001', gDate: '20.09.26', gWDay: 'So', gTime: '17:00',
  gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2', gHomeGoals: '6', gGuestGoals: '5',
  gHomeGoals_1: '3', gGuestGoals_1: '3', gGymnasiumName: 'Musterhalle', gGymnasiumTown: 'Musterstadt',
}
const game = LeagueMapper.game(raw)
const shot = (o: Partial<Shot>): Shot => ({ id: Math.random().toString(), nr: '7', x: 0, y: 9, gx: 0.1, gy: 0.9, result: 'goal', sevenM: false, side: 'opp', t: 60, gk: '1', ...o })

describe('KI-Datenblatt Spiel', () => {
  const analysis = GameAnalyzer.analyze(report, teams)
  const model = GameReport.build({ game, league: 'Testliga', own: 'SU Beispielh. 2', analysis, meta: () => new Map(), note: { rating: 3, notes: 'Rückzug zu langsam.' }, today: '2026-12-21' })
  const live = LiveReport.build({ shots: [shot({ result: 'saved' }), shot({ side: 'own', gk: '16' })], own: 'SU Beispielh. 2', opp: 'TV Musterstadt', ownRoster: new Map(), oppRoster: new Map() })
  const facts = AiFacts.game({ model, live })
  test('enthält Ergebnis, Bewertung, Vergleich, Spieler:innen, Notizen', () => {
    expect(facts).toContain('Endstand 6:5')
    expect(facts).toContain('Sicht: SU Beispielh. 2')
    expect(facts).toContain('Längste Torflaute: 30:00 min | 24:00 min')
    expect(facts).toContain('Dora Gast')
    expect(facts).toContain('Bewertung: 3 von 5 Sternen')
    expect(facts).toContain('Rückzug zu langsam.')
  })
  test('enthält Live-Erfassung mit Torhüter:innen', () => {
    expect(facts).toContain('## Live-Erfassung')
    expect(facts).toContain('Torhüter:in #1: 1/1 gehalten (100 %)')
  })
})

describe('KI-Datenblatt Gegner', () => {
  const season = TeamSeasonAnalyzer.analyze('TV Musterstadt', [game], new Map([['99', report]]))
  const own = TeamSeasonAnalyzer.analyze('SU Beispielh. 2', [game], new Map([['99', report]]))
  const model = OpponentReport.build({
    own: 'SU Beispielh. 2', opponent: 'TV Musterstadt', league: 'Testliga', ownSeason: own, oppSeason: season, table: null, games: [game],
    meta: new Map([['anna beispiel', { notes: 'Zieht immer nach innen.' }]]), today: '2026-12-21',
  })
  const ownShots = [shot({ side: 'own', gk: '1', gx: 0.9, gy: 0.1 }), shot({ side: 'own', gk: '1', result: 'saved' })]
  const facts = AiFacts.opponent({
    model,
    ranks: LeagueRanks.of('TV Musterstadt', { 'TV Musterstadt': season, 'SU Beispielh. 2': own }),
    oppSeason: season,
    keepers: GoalkeeperStats.byKeeper(ownShots).map((k) => ({ ...k, name: null })),
    duelNotes: [{ date: '2026-09-20', score: '6:5', rating: 2, notes: 'Deren 7 nicht in den Griff bekommen.' }],
  })
  test('enthält Kennzahlen, Liga-Vergleich, Spielernotizen, Torhüter:innen, Duell-Notizen', () => {
    expect(facts).toContain('# Gegner TV Musterstadt')
    expect(facts).toContain('## Liga-Vergleich')
    expect(facts).toContain('Notiz Trainerteam: Zieht immer nach innen.')
    expect(facts).toContain('#1: 1 Paraden bei 2 Würfen aufs Tor (50 %)')
    expect(facts).toContain('Deren 7 nicht in den Griff bekommen.')
  })
  test('bleibt unter der Obergrenze', () => {
    expect(facts.length).toBeLessThanOrEqual(AiFacts.MAX_LENGTH)
  })
})
