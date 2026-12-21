import type { GameEvent, ParsedReport, Side, TeamLabels } from '../h4a/types'
import { nameKey, otherSide } from '../h4a/util'
import type { Drought, GameAnalysis, PlayerLine, SideStats, TimeoutEffect } from './types'

/**
 * Wertet einen Spielbericht aus: Tore/7m/Strafen je Spieler, Verlauf, Läufe,
 * Über-/Unterzahl, Wirkung der Auszeiten.
 */
export class GameAnalyzer {
  static readonly PENALTY_SECONDS = 120
  static readonly TIMEOUT_WINDOW = 300

  private readonly events: GameEvent[]
  private readonly hasEvents: boolean

  constructor(
    private readonly report: ParsedReport,
    private readonly labels: TeamLabels = {},
  ) {
    this.events = [...report.events].sort((a, b) => a.t - b.t)
    this.hasEvents = this.events.some(GameAnalyzer.isGoal)
  }

  static analyze(report: ParsedReport, labels?: TeamLabels) {
    return new GameAnalyzer(report, labels).run()
  }

  static isGoal(e: GameEvent) {
    return e.type === 'goal' || e.type === '7m-goal'
  }

  static segment(t: number) {
    return Math.min(5, Math.max(0, Math.floor((t - 1) / 600)))
  }

  static emptyPlayer(nr: string, name: string): PlayerLine {
    return { key: nameKey(name), nr, name, goals: 0, fieldGoals: 0, sevenMGoals: 0, sevenMAttempts: 0, warnings: 0, twoMin: 0, disq: 0 }
  }

  run(): GameAnalysis {
    const stats = { home: this.side('home'), guest: this.side('guest') }
    const { timeline, leadChanges, ties } = this.flow(stats)
    const first = this.events.find((e) => GameAnalyzer.isGoal(e) && e.side)
    return { ...stats, timeline, leadChanges, ties, firstGoal: first?.side ?? null, timeoutEffects: this.timeoutEffects(), hasEvents: this.hasEvents }
  }

  private side(s: Side): SideStats {
    const sheet = this.report[s]
    const own = this.events.filter((e) => e.side === s)
    const players = this.hasEvents ? this.playersFromEvents(s, own) : this.playersFromRoster(s)
    const list = [...players.values()].sort((a, b) => b.goals - a.goals || Number(a.nr) - Number(b.nr))
    const sum = (k: keyof PlayerLine) => list.reduce((acc, p) => acc + (p[k] as number), 0)
    const count = (type: GameEvent['type']) => own.filter((e) => e.type === type).length
    const segments = [0, 0, 0, 0, 0, 0]
    for (const e of own) if (GameAnalyzer.isGoal(e)) segments[GameAnalyzer.segment(e.t)]! += 1
    const penaltySegments = [0, 0, 0, 0, 0, 0]
    for (const e of own) if (e.type === '2min' || e.type === 'disq') penaltySegments[GameAnalyzer.segment(e.t)]! += 1
    const idx = s === 'home' ? 0 : 1
    return {
      team: this.labels[s] ?? sheet.name,
      reportName: sheet.name,
      goals: this.report.final ? this.report.final[idx] : sum('goals'),
      halftime: this.report.halftime ? this.report.halftime[idx] : null,
      fieldGoals: sum('fieldGoals'),
      sevenMGoals: sum('sevenMGoals'),
      sevenMAttempts: sum('sevenMAttempts'),
      // Strafen inkl. Offizielle
      warnings: count('warning') || sum('warnings'),
      twoMin: count('2min') || sum('twoMin'),
      disq: count('disq') || sum('disq'),
      timeouts: own.filter((e) => e.type === 'timeout').map((e) => e.t),
      segments,
      bestRun: null,
      longestDrought: this.hasEvents ? this.drought(own) : null,
      penaltySegments,
      maxLead: 0,
      goalsPowerplay: 0,
      goalsShorthanded: 0,
      concededPowerplay: 0,
      concededShorthanded: 0,
      players: list,
      officials: sheet.officials,
    }
  }

  /** Längste Zeit ohne eigenes Tor, vom Anpfiff bis zum letzten Ereignis (mind. 60:00) */
  private drought(own: GameEvent[]): Drought {
    const end = Math.max(3600, this.events.at(-1)?.t ?? 0)
    const marks = [0, ...own.filter(GameAnalyzer.isGoal).map((e) => e.t), end]
    let best: Drought = { seconds: 0, from: 0, to: 0 }
    for (let i = 1; i < marks.length; i++) {
      const seconds = marks[i]! - marks[i - 1]!
      if (seconds > best.seconds) best = { seconds, from: marks[i - 1]!, to: marks[i]! }
    }
    return best
  }

  private rosterMap(s: Side) {
    const map = new Map<string, PlayerLine>()
    for (const p of this.report[s].players) map.set(`${p.nr}|${nameKey(p.name)}`, GameAnalyzer.emptyPlayer(p.nr, p.name))
    return map
  }

  private playersFromEvents(s: Side, own: GameEvent[]) {
    const players = this.rosterMap(s)
    for (const e of own) {
      if (!e.name || !e.nr || /^[A-E]$/.test(e.nr)) continue // Offizielle
      const id = `${e.nr}|${nameKey(e.name)}`
      if (!players.has(id)) players.set(id, GameAnalyzer.emptyPlayer(e.nr, e.name))
      const p = players.get(id)!
      switch (e.type) {
        case 'goal': p.goals++; p.fieldGoals++; break
        case '7m-goal': p.goals++; p.sevenMGoals++; p.sevenMAttempts++; break
        case '7m-miss': p.sevenMAttempts++; break
        case 'warning': p.warnings++; break
        case '2min': p.twoMin++; break
        case 'disq': p.disq++; break
      }
    }
    return players
  }

  /** Bericht ohne Spielverlauf: Werte aus der Mannschaftsliste */
  private playersFromRoster(s: Side) {
    const players = this.rosterMap(s)
    for (const r of this.report[s].players) {
      const p = players.get(`${r.nr}|${nameKey(r.name)}`)!
      p.goals = r.goals
      p.sevenMGoals = r.sevenMGoals
      p.sevenMAttempts = r.sevenMAttempts
      p.fieldGoals = Math.max(0, r.goals - r.sevenMGoals)
    }
    return players
  }

  private isShort(s: Side, t: number) {
    return this.events.some(
      (p) => (p.type === '2min' || p.type === 'disq') && p.side === s && p.t < t && t <= p.t + GameAnalyzer.PENALTY_SECONDS,
    )
  }

  /** Spielverlauf, Führungswechsel, Läufe, Über-/Unterzahl (schreibt in stats) */
  private flow(stats: Record<Side, SideStats>) {
    const timeline: GameAnalysis['timeline'] = [{ t: 0, home: 0, guest: 0 }]
    const score = { home: 0, guest: 0 }
    let leader: Side | null = null
    let leadChanges = 0
    let ties = 0
    let run: { side: Side; goals: number; from: number; to: number } | null = null
    const closeRun = () => {
      if (!run) return
      const best = stats[run.side].bestRun
      if (!best || run.goals > best.goals) stats[run.side].bestRun = { goals: run.goals, from: run.from, to: run.to }
    }
    for (const e of this.events) {
      if (!GameAnalyzer.isGoal(e) || !e.side) continue
      const opp = otherSide(e.side)
      score[e.side]++
      timeline.push({ t: e.t, ...score })
      stats.home.maxLead = Math.max(stats.home.maxLead, score.home - score.guest)
      stats.guest.maxLead = Math.max(stats.guest.maxLead, score.guest - score.home)
      const now: Side | null = score.home > score.guest ? 'home' : score.guest > score.home ? 'guest' : null
      if (now && leader && now !== leader) leadChanges++
      if (!now) ties++
      if (now) leader = now
      if (run && run.side === e.side) {
        run.goals++
        run.to = e.t
      } else {
        closeRun()
        run = { side: e.side, goals: 1, from: e.t, to: e.t }
      }
      const ownShort = this.isShort(e.side, e.t)
      const oppShort = this.isShort(opp, e.t)
      if (oppShort && !ownShort) {
        stats[e.side].goalsPowerplay++
        stats[opp].concededShorthanded++
      }
      if (ownShort && !oppShort) {
        stats[e.side].goalsShorthanded++
        stats[opp].concededPowerplay++
      }
    }
    closeRun()
    return { timeline, leadChanges, ties }
  }

  private goalsIn(s: Side, from: number, to: number) {
    return this.events.filter((e) => GameAnalyzer.isGoal(e) && e.side === s && e.t > from && e.t <= to).length
  }

  private timeoutEffects(): TimeoutEffect[] {
    const w = GameAnalyzer.TIMEOUT_WINDOW
    return this.events
      .filter((e) => e.type === 'timeout' && e.side)
      .map((e) => {
        const s = e.side!
        const o = otherSide(s)
        return {
          side: s,
          t: e.t,
          before: [this.goalsIn(s, e.t - w, e.t), this.goalsIn(o, e.t - w, e.t)],
          after: [this.goalsIn(s, e.t, e.t + w), this.goalsIn(o, e.t, e.t + w)],
        }
      })
  }
}
