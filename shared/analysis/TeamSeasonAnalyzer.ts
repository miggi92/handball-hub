import type { Game, ParsedReport, Side } from '../h4a/types'
import { otherSide } from '../h4a/util'
import { GameAnalyzer } from './GameAnalyzer'
import type { SeasonPlayer, TeamGameRow, TeamSeason } from './types'

/** Saison-Auswertung einer Mannschaft über alle gespielten Spiele einer Liga. */
export class TeamSeasonAnalyzer {
  private static readonly PLAYER_SUMS = ['goals', 'fieldGoals', 'sevenMGoals', 'sevenMAttempts', 'warnings', 'twoMin', 'disq'] as const

  /**
   * @param team    Kurzname wie im Spielplan
   * @param games   Spiele der Liga
   * @param reports sGID -> geparster Bericht (fehlende Berichte zählen nur fürs Ergebnis)
   */
  constructor(
    private readonly team: string,
    private readonly games: Game[],
    private readonly reports: Map<string, ParsedReport>,
  ) {}

  static analyze(team: string, games: Game[], reports: Map<string, ParsedReport>) {
    return new TeamSeasonAnalyzer(team, games, reports).run()
  }

  rows(): TeamGameRow[] {
    const rows: TeamGameRow[] = []
    for (const game of this.games) {
      if (game.home !== this.team && game.guest !== this.team) continue
      if (game.homeGoals == null || game.guestGoals == null) continue
      const side: Side = game.home === this.team ? 'home' : 'guest'
      const goalsFor = side === 'home' ? game.homeGoals : game.guestGoals
      const goalsAgainst = side === 'home' ? game.guestGoals : game.homeGoals
      const report = game.reportId ? this.reports.get(game.reportId) : undefined
      rows.push({
        game,
        side,
        opponent: side === 'home' ? game.guest : game.home,
        goalsFor,
        goalsAgainst,
        result: goalsFor > goalsAgainst ? 'S' : goalsFor < goalsAgainst ? 'N' : 'U',
        analysis: report ? GameAnalyzer.analyze(report, { home: game.home, guest: game.guest }) : null,
      })
    }
    return rows.sort((a, b) => `${a.game.date} ${a.game.time}`.localeCompare(`${b.game.date} ${b.game.time}`))
  }

  run(): TeamSeason {
    const rows = this.rows()
    const s = this.empty(rows)
    const players = new Map<string, SeasonPlayer>()
    for (const r of rows) {
      const rec = r.side === 'home' ? s.home : s.away
      if (r.result === 'S') rec.won++
      else if (r.result === 'U') rec.draw++
      else rec.lost++
      const { homeHalftime: hh, guestHalftime: gh } = r.game
      if (hh != null && gh != null) {
        s.halftimeFor += r.side === 'home' ? hh : gh
        s.halftimeAgainst += r.side === 'home' ? gh : hh
      }
      if (r.analysis) this.addAnalysis(s, r, players)
    }
    s.players = [...players.values()].sort((a, b) => b.goals - a.goals || a.name.localeCompare(b.name, 'de'))
    return s
  }

  private addAnalysis(s: TeamSeason, r: TeamGameRow, players: Map<string, SeasonPlayer>) {
    const own = r.analysis![r.side]
    const opp = r.analysis![otherSide(r.side)]
    s.withReport++
    s.fieldGoals += own.fieldGoals
    s.sevenMGoals += own.sevenMGoals
    s.sevenMAttempts += own.sevenMAttempts
    s.sevenMGoalsAgainst += opp.sevenMGoals
    s.sevenMAttemptsAgainst += opp.sevenMAttempts
    s.warnings += own.warnings
    s.twoMin += own.twoMin
    s.disq += own.disq
    s.twoMinAgainst += opp.twoMin
    s.timeouts += own.timeouts.length
    own.segments.forEach((v, i) => (s.segmentsFor[i]! += v))
    opp.segments.forEach((v, i) => (s.segmentsAgainst[i]! += v))
    s.goalsPowerplay += own.goalsPowerplay
    s.goalsShorthanded += own.goalsShorthanded
    s.concededPowerplay += own.concededPowerplay
    s.concededShorthanded += own.concededShorthanded
    for (const p of own.players) {
      if (!players.has(p.key))
        players.set(p.key, { ...GameAnalyzer.emptyPlayer(p.nr, p.name), games: 0, numbers: [], lastSeen: r.game.date })
      const sp = players.get(p.key)!
      sp.games++
      sp.nr = p.nr
      if (!sp.numbers.includes(p.nr)) sp.numbers.push(p.nr)
      sp.lastSeen = r.game.date
      for (const k of TeamSeasonAnalyzer.PLAYER_SUMS) sp[k] += p[k]
    }
  }

  private empty(rows: TeamGameRow[]): TeamSeason {
    const zero6 = () => [0, 0, 0, 0, 0, 0]
    return {
      team: this.team,
      played: rows.length,
      won: rows.filter((r) => r.result === 'S').length,
      draw: rows.filter((r) => r.result === 'U').length,
      lost: rows.filter((r) => r.result === 'N').length,
      goalsFor: rows.reduce((a, r) => a + r.goalsFor, 0),
      goalsAgainst: rows.reduce((a, r) => a + r.goalsAgainst, 0),
      halftimeFor: 0,
      halftimeAgainst: 0,
      withReport: 0,
      fieldGoals: 0,
      sevenMGoals: 0,
      sevenMAttempts: 0,
      sevenMGoalsAgainst: 0,
      sevenMAttemptsAgainst: 0,
      warnings: 0,
      twoMin: 0,
      disq: 0,
      twoMinAgainst: 0,
      timeouts: 0,
      segmentsFor: zero6(),
      segmentsAgainst: zero6(),
      goalsPowerplay: 0,
      goalsShorthanded: 0,
      concededPowerplay: 0,
      concededShorthanded: 0,
      form: rows.slice(-5),
      home: { won: 0, draw: 0, lost: 0 },
      away: { won: 0, draw: 0, lost: 0 },
      games: rows,
      players: [],
    }
  }
}
