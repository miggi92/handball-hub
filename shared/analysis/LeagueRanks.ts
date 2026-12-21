// Liga-Vergleich: Wo steht eine Mannschaft bei einzelnen Kennzahlen im Vergleich zu allen Mannschaften der Liga?
import { avg, pct } from './format'
import type { TeamSeason } from './types'

export interface LeagueRank {
  key: string
  label: string
  value: number | null
  unit: '' | '%'
  /** Platz 1 = bester Wert der Liga */
  rank: number | null
  of: number
  /** Liga-Durchschnitt */
  avg: number | null
  better: 'high' | 'low'
}

type Metric = { key: string; label: string; f: (s: TeamSeason) => number | null; better: 'high' | 'low'; unit?: '' | '%' }

export class LeagueRanks {
  static readonly METRICS: Metric[] = [
    { key: 'goalsFor', label: 'Tore / Spiel', f: (s) => (s.played ? avg(s.goalsFor, s.played) : null), better: 'high' },
    { key: 'goalsAgainst', label: 'Gegentore / Spiel', f: (s) => (s.played ? avg(s.goalsAgainst, s.played) : null), better: 'low' },
    { key: 'diff', label: 'Tordifferenz / Spiel', f: (s) => (s.played ? avg(s.goalsFor - s.goalsAgainst, s.played) : null), better: 'high' },
    { key: 'secondHalf', label: 'Tordifferenz 2. Halbzeit / Spiel', f: (s) => (s.played ? avg(s.goalsFor - s.halftimeFor - (s.goalsAgainst - s.halftimeAgainst), s.played) : null), better: 'high' },
    { key: 'sevenM', label: '7m-Quote', f: (s) => pct(s.sevenMGoals, s.sevenMAttempts), better: 'high', unit: '%' },
    { key: 'twoMin', label: '2 Min / Spiel', f: (s) => (s.withReport ? avg(s.twoMin, s.withReport) : null), better: 'low' },
    { key: 'powerplay', label: 'Tore in Überzahl / Spiel', f: (s) => (s.withReport ? avg(s.goalsPowerplay, s.withReport) : null), better: 'high' },
    { key: 'lastTen', label: 'Gegentore letzte 10 Min / Spiel', f: (s) => (s.withReport ? avg(s.segmentsAgainst[5] ?? 0, s.withReport) : null), better: 'low' },
  ]

  /** Rangliste für eine Mannschaft; teams = alle Mannschaften der Liga (inkl. ihr selbst) */
  static of(team: string, teams: Record<string, TeamSeason>): LeagueRank[] {
    const all = Object.values(teams).filter((s) => s.played > 0)
    const me = teams[team]
    return LeagueRanks.METRICS.map((m) => {
      const values = all.map(m.f).filter((v): v is number => v != null)
      const value = me ? m.f(me) : null
      const ahead = value == null ? 0 : values.filter((v) => (m.better === 'high' ? v > value : v < value)).length
      return {
        key: m.key,
        label: m.label,
        value,
        unit: m.unit ?? '',
        rank: value == null ? null : ahead + 1,
        of: values.length,
        avg: values.length ? Math.round((values.reduce((a, b) => a + b, 0) / values.length) * 10) / 10 : null,
        better: m.better,
      }
    })
  }

  /** Stärken/Schwächen: Kennzahlen im oberen bzw. unteren Viertel der Liga */
  static extremes(ranks: LeagueRank[]) {
    const top = ranks.filter((r) => r.rank != null && r.of >= 4 && r.rank <= Math.ceil(r.of / 4))
    const bottom = ranks.filter((r) => r.rank != null && r.of >= 4 && r.rank > r.of - Math.ceil(r.of / 4))
    return { top, bottom }
  }
}
