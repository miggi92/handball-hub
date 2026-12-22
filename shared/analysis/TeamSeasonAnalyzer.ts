import type { Game, ParsedReport, Side } from '../h4a/types'
import { otherSide } from '../h4a/util'
import { GameAnalyzer } from './GameAnalyzer'
import type { Record3, SeasonExtras, SeasonPlayer, TeamGameRow, TeamSeason } from './types'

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
    TeamSeasonAnalyzer.addRecent(s.players, rows)
    s.more = { ...TeamSeasonAnalyzer.extras(rows), spectators: this.spectators(rows) }
    return s
  }

  /** Tore je Spieler:in in den letzten 5 Spielen mit Bericht */
  private static addRecent(players: SeasonPlayer[], rows: TeamGameRow[]) {
    const last = rows.filter((r) => r.analysis).slice(-5)
    for (const p of players) {
      p.recent = last.map((r) => r.analysis![r.side].players.find((x) => x.key === p.key)?.goals ?? null)
    }
  }

  private spectators(rows: TeamGameRow[]) {
    const counts = rows.map((r) => (r.game.reportId ? this.reports.get(r.game.reportId)?.spectators : null)).filter((n) => n != null)
    return { total: counts.reduce((a, n) => a + n, 0), games: counts.length }
  }

  private static count(rec: Record3, r: TeamGameRow) {
    if (r.result === 'S') rec.won++
    else if (r.result === 'U') rec.draw++
    else rec.lost++
  }

  /** Knappe Spiele, Halbzeitstand, erstes Tor, Heim/Auswärts, Flauten, Läufe, Strafen je Phase */
  static extras(rows: TeamGameRow[]): SeasonExtras {
    const rec = (): Record3 => ({ won: 0, draw: 0, lost: 0 })
    const zero6 = () => [0, 0, 0, 0, 0, 0]
    const x: SeasonExtras = {
      close: rec(),
      clear: rec(),
      atHalftime: { leading: rec(), level: rec(), trailing: rec() },
      scoredFirst: rec(),
      concededFirst: rec(),
      home: { played: 0, goalsFor: 0, goalsAgainst: 0 },
      away: { played: 0, goalsFor: 0, goalsAgainst: 0 },
      droughtAvg: null,
      droughtMax: null,
      runsFor: 0,
      runsAgainst: 0,
      bestRun: null,
      penaltySegments: zero6(),
      penaltySegmentsAgainst: zero6(),
      scorersAvg: null,
      withEvents: 0,
    }
    let droughtSum = 0
    let scorers = 0
    let withReport = 0
    for (const r of rows) {
      const diff = r.goalsFor - r.goalsAgainst
      if (Math.abs(diff) <= 2) TeamSeasonAnalyzer.count(x.close, r)
      if (Math.abs(diff) >= 6) TeamSeasonAnalyzer.count(x.clear, r)
      const { homeHalftime: hh, guestHalftime: gh } = r.game
      if (hh != null && gh != null) {
        const ht = r.side === 'home' ? hh - gh : gh - hh
        TeamSeasonAnalyzer.count(ht > 0 ? x.atHalftime.leading : ht < 0 ? x.atHalftime.trailing : x.atHalftime.level, r)
      }
      const venue = r.side === 'home' ? x.home : x.away
      venue.played++
      venue.goalsFor += r.goalsFor
      venue.goalsAgainst += r.goalsAgainst
      const a = r.analysis
      if (!a) continue
      const own = a[r.side]
      const opp = a[otherSide(r.side)]
      withReport++
      scorers += own.players.filter((p) => p.goals > 0).length
      own.penaltySegments?.forEach((v, i) => (x.penaltySegments[i]! += v))
      opp.penaltySegments?.forEach((v, i) => (x.penaltySegmentsAgainst[i]! += v))
      if (!a.hasEvents) continue
      x.withEvents++
      if (a.firstGoal) TeamSeasonAnalyzer.count(a.firstGoal === r.side ? x.scoredFirst : x.concededFirst, r)
      if ((own.bestRun?.goals ?? 0) >= 4) x.runsFor++
      if ((opp.bestRun?.goals ?? 0) >= 4) x.runsAgainst++
      if (own.bestRun && own.bestRun.goals > (x.bestRun?.goals ?? 0)) x.bestRun = { ...own.bestRun, opponent: r.opponent, date: r.game.date }
      const d = own.longestDrought
      if (d) {
        droughtSum += d.seconds
        if (!x.droughtMax || d.seconds > x.droughtMax.seconds) x.droughtMax = { ...d, opponent: r.opponent, date: r.game.date }
      }
    }
    x.droughtAvg = x.withEvents ? Math.round(droughtSum / x.withEvents) : null
    x.scorersAvg = withReport ? Math.round((scorers / withReport) * 10) / 10 : null
    return x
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
