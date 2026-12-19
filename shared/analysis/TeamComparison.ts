// Vergleich zweier Mannschaften derselben Liga (eigene vs. Gegner) – Kennzahlen, Spielphasen, Punkteverlauf.
import type { TeamSeason } from './types'
import { avg, pct } from './format'

export interface ComparisonMetric {
  key: string
  label: string
  own: number | null
  opp: number | null
  unit: '' | '%'
  /** Welche Richtung ist gut? „high“ = mehr ist besser, „low“ = weniger ist besser */
  better: 'high' | 'low'
  hint?: string
}

export interface PointsStep {
  n: number // n-tes Spiel der Mannschaft
  points: number // Punkte nach diesem Spiel (Sieg 2, Unentschieden 1)
  date: string
  opponent: string
  result: 'S' | 'U' | 'N'
  score: string
}

export class TeamComparison {
  constructor(
    readonly own: TeamSeason,
    readonly opp: TeamSeason,
  ) {}

  /** Kennzahlen pro Spiel bzw. als Quote, jeweils für beide Mannschaften */
  metrics(): ComparisonMetric[] {
    const m = (key: string, label: string, f: (s: TeamSeason) => number | null, better: 'high' | 'low', unit: '' | '%' = '', hint?: string): ComparisonMetric => ({
      key,
      label,
      own: f(this.own),
      opp: f(this.opp),
      unit,
      better,
      hint,
    })
    const perReport = (v: (s: TeamSeason) => number) => (s: TeamSeason) => (s.withReport ? avg(v(s), s.withReport) : null)
    return [
      m('points', 'Punkte / Spiel', (s) => (s.played ? avg(2 * s.won + s.draw, s.played) : null), 'high'),
      m('goalsFor', 'Tore / Spiel', (s) => (s.played ? avg(s.goalsFor, s.played) : null), 'high'),
      m('goalsAgainst', 'Gegentore / Spiel', (s) => (s.played ? avg(s.goalsAgainst, s.played) : null), 'low'),
      m('firstHalf', 'Tore 1. Halbzeit', (s) => (s.played ? avg(s.halftimeFor, s.played) : null), 'high'),
      m('secondHalf', 'Tore 2. Halbzeit', (s) => (s.played ? avg(s.goalsFor - s.halftimeFor, s.played) : null), 'high'),
      m('sevenM', '7m-Quote', (s) => pct(s.sevenMGoals, s.sevenMAttempts), 'high', '%'),
      m('sevenMDrawn', '7m herausgeholt / Spiel', perReport((s) => s.sevenMAttempts), 'high'),
      m('twoMin', '2 Min / Spiel', perReport((s) => s.twoMin), 'low'),
      m('powerplay', 'Tore in Überzahl / Spiel', perReport((s) => s.goalsPowerplay), 'high'),
      m('topScorer', 'Anteil beste Werfer:in', (s) => TeamComparison.topShare(s, 1), 'low', '%', 'je höher, desto abhängiger von einer Person'),
      m('top3', 'Anteil Top 3', (s) => TeamComparison.topShare(s, 3), 'low', '%'),
    ]
  }

  /** Durchschnittliche Tore je 10-Minuten-Abschnitt (erzielt bzw. kassiert) */
  segments(kind: 'for' | 'against') {
    const of = (s: TeamSeason) => (kind === 'for' ? s.segmentsFor : s.segmentsAgainst).map((v) => avg(v, s.withReport))
    return { own: of(this.own), opp: of(this.opp) }
  }

  /** Punkteverlauf beider Mannschaften (kumuliert nach jedem Spiel) */
  pointsRace() {
    return { own: TeamComparison.points(this.own), opp: TeamComparison.points(this.opp) }
  }

  static points(s: TeamSeason): PointsStep[] {
    let points = 0
    return s.games.map((r, i) => {
      points += r.result === 'S' ? 2 : r.result === 'U' ? 1 : 0
      return { n: i + 1, points, date: r.game.date, opponent: r.opponent, result: r.result, score: `${r.goalsFor}:${r.goalsAgainst}` }
    })
  }

  /** Anteil der Tore, die die besten `n` Werfer:innen erzielt haben (in %) */
  static topShare(s: TeamSeason, n: number) {
    const total = s.players.reduce((sum, p) => sum + p.goals, 0)
    const top = [...s.players].sort((a, b) => b.goals - a.goals).slice(0, n).reduce((sum, p) => sum + p.goals, 0)
    return pct(top, total)
  }

  /** Wer hat bei einer Kennzahl die Nase vorn? */
  static leader(m: ComparisonMetric): 'own' | 'opp' | 'even' | null {
    if (m.own == null || m.opp == null) return null
    if (m.own === m.opp) return 'even'
    return (m.own > m.opp) === (m.better === 'high') ? 'own' : 'opp'
  }
}
