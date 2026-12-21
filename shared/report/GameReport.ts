// Inhalt des teilbaren Spielberichts (PDF): reine Daten, unabhängig von der Darstellung.
import type { Game, Side } from '../h4a/types'
import { nameKey, otherSide } from '../h4a/util'
import { GameInsights } from '../analysis/GameInsights'
import { PositionStats } from '../analysis/PositionStats'
import { SEGMENT_LABELS } from '../analysis/format'
import type { GameAnalysis, Insight, PlayerLine, PlayerMeta, PositionStat } from '../analysis/types'
import { OpponentReport } from './OpponentReport'

export interface GameReportPlayer {
  nr: string
  name: string
  position: string | null
  tags: string[]
  goals: number
  sevenM: string // "2/3" oder "–"
  twoMin: number
  warnings: number
  disq: number
}

export interface GameReportTeam {
  name: string
  players: GameReportPlayer[]
  positions: PositionStat[]
  officials: string[]
}

export interface CompareRow {
  label: string
  own: string | number
  opp: string | number
}

export interface GameReportModel {
  created: string // YYYY-MM-DD
  league: string
  date: string
  time: string
  venue: string
  home: string
  guest: string
  score: string | null
  halftime: string | null
  spectators: number | null
  /** Sicht des Berichts (eigene Mannschaft, sonst Heim) */
  side: Side
  own: string
  opp: string
  involved: boolean
  hasReport: boolean
  insights: Insight[]
  compare: CompareRow[]
  /** Spielverlauf: Tordifferenz aus Sicht von own, Zeit in Sekunden */
  flow: { t: number; diff: number }[]
  timeouts: { t: number; own: boolean }[]
  leadChanges: number
  ties: number
  segments: { labels: string[]; own: number[]; opp: number[] }
  /** eigene Sicht zuerst */
  teams: GameReportTeam[]
  rating: number | null
  notes: string | null
}

export interface GameReportInput {
  game: Game
  league: string
  own: string // Name der eigenen Mannschaft
  analysis: GameAnalysis | null
  spectators?: number | null
  meta: (team: string) => Map<string, PlayerMeta>
  note?: { rating: number | null; notes: string | null } | null
  today: string
}

export class GameReport {
  static build(i: GameReportInput): GameReportModel {
    const g = i.game
    const involved = g.home === i.own || g.guest === i.own
    const side: Side = g.guest === i.own ? 'guest' : 'home'
    const other = otherSide(side)
    const a = i.analysis
    const half = g.homeHalftime != null && g.guestHalftime != null ? `${g.homeHalftime}:${g.guestHalftime}` : null
    return {
      created: i.today,
      league: i.league,
      date: g.date,
      time: g.time,
      venue: OpponentReport.game(g)!.venue,
      home: g.home,
      guest: g.guest,
      score: g.homeGoals != null && g.guestGoals != null ? `${g.homeGoals}:${g.guestGoals}` : null,
      halftime: half,
      spectators: i.spectators ?? null,
      side,
      own: g[side],
      opp: g[other],
      involved,
      hasReport: !!a,
      insights: a ? GameInsights.for(a, side) : [],
      compare: a ? GameReport.compare(a, side) : [],
      flow: a?.hasEvents ? a.timeline.map((p) => ({ t: p.t, diff: p[side] - p[other] })) : [],
      timeouts: a ? [...a[side].timeouts.map((t) => ({ t, own: true })), ...a[other].timeouts.map((t) => ({ t, own: false }))] : [],
      leadChanges: a?.leadChanges ?? 0,
      ties: a?.ties ?? 0,
      segments: { labels: SEGMENT_LABELS, own: a?.hasEvents ? a[side].segments : [], opp: a?.hasEvents ? a[other].segments : [] },
      teams: a ? [side, other].map((s) => GameReport.team(a, s, g[s], i.meta(g[s]))) : [],
      rating: involved ? (i.note?.rating ?? null) : null,
      notes: involved ? i.note?.notes?.trim() || null : null,
    }
  }

  /** Vergleichstabelle wie auf der Spielseite */
  static compare(a: GameAnalysis, side: Side): CompareRow[] {
    const o = a[side]
    const g = a[otherSide(side)]
    return [
      { label: 'Feldtore', own: o.fieldGoals, opp: g.fieldGoals },
      { label: '7m', own: `${o.sevenMGoals}/${o.sevenMAttempts}`, opp: `${g.sevenMGoals}/${g.sevenMAttempts}` },
      { label: 'Verwarnungen', own: o.warnings, opp: g.warnings },
      { label: '2 Minuten', own: o.twoMin, opp: g.twoMin },
      { label: 'Disqualifikation', own: o.disq, opp: g.disq },
      { label: 'Auszeiten', own: o.timeouts.length, opp: g.timeouts.length },
      { label: 'Höchste Führung', own: o.maxLead, opp: g.maxLead },
      { label: 'Bester Lauf', own: o.bestRun?.goals ?? 0, opp: g.bestRun?.goals ?? 0 },
      ...(a.hasEvents
        ? [
            { label: 'Längste Torflaute', own: GameReport.mmss(o.longestDrought?.seconds), opp: GameReport.mmss(g.longestDrought?.seconds) },
            { label: 'Erstes Tor', own: a.firstGoal === side ? 'ja' : '–', opp: a.firstGoal === otherSide(side) ? 'ja' : '–' },
          ]
        : []),
    ]
  }

  /** Sekunden -> "8:30 min" */
  static mmss(s: number | null | undefined) {
    if (s == null) return '–'
    return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} min`
  }

  static team(a: GameAnalysis, side: Side, name: string, meta: Map<string, PlayerMeta>): GameReportTeam {
    const s = a[side]
    return {
      name,
      players: [...s.players].sort((x, y) => y.goals - x.goals || x.name.localeCompare(y.name, 'de')).map((p) => GameReport.player(p, meta)),
      positions: PositionStats.compute(s.players, meta).filter((p) => p.goals > 0),
      officials: s.officials.map((o) => `${o.role}: ${o.name}`),
    }
  }

  static player(p: PlayerLine, meta: Map<string, PlayerMeta>): GameReportPlayer {
    const m = meta.get(p.key) ?? meta.get(nameKey(p.name))
    return {
      nr: p.nr,
      name: p.name,
      position: m?.position ?? null,
      tags: [m?.u21 && 'U21', m?.youth && 'Jugend', m?.throwingHand === 'links' && 'Linkshand'].filter((t): t is string => !!t),
      goals: p.goals,
      sevenM: p.sevenMAttempts ? `${p.sevenMGoals}/${p.sevenMAttempts}` : '–',
      twoMin: p.twoMin,
      warnings: p.warnings,
      disq: p.disq,
    }
  }

  /** z. B. Spiel_2026-12-13_TV-Musterstadt_vs_SU-Beispiel.pdf */
  static fileName(m: Pick<GameReportModel, 'date' | 'home' | 'guest'>) {
    return `Spiel_${m.date}_${OpponentReport.slug(m.home)}_vs_${OpponentReport.slug(m.guest)}.pdf`
  }
}
