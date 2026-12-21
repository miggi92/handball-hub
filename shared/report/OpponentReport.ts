// Inhalt der teilbaren Gegneranalyse (PDF): reine Daten, unabhängig von der Darstellung.
import type { Game, TableRow } from '../h4a/types'
import { POSITIONS } from '../analysis/positions'
import { PositionStats } from '../analysis/PositionStats'
import { SEGMENT_LABELS, avg, pct } from '../analysis/format'
import { TeamComparison, type ComparisonMetric, type PointsStep } from '../analysis/TeamComparison'
import type { PlayerMeta, PositionStat, TeamSeason } from '../analysis/types'
import { nameKey } from '../h4a/util'

/** Zahl im deutschen Format (Komma) */
const de = (n: number) => n.toLocaleString('de-DE')

export interface ReportPlayer {
  nr: string
  name: string
  position: string | null // Kürzel, z. B. RL
  tags: string[] // U21, Jugend, Linkshand
  games: number
  goals: number
  perGame: number
  sevenM: string // "5/7"
  twoMin: number
  disq: number
  notes: string | null
}

export interface ReportGame {
  date: string
  time: string
  home: string
  guest: string
  score: string | null
  venue: string
}

export interface OpponentReportModel {
  own: string
  opponent: string
  league: string
  created: string // YYYY-MM-DD
  table: { rank: number; points: string; goals: string; played: number } | null
  nextDuel: ReportGame | null
  duels: ReportGame[]
  keyPoints: string[]
  metrics: ComparisonMetric[]
  race: { own: PointsStep[]; opp: PointsStep[] }
  segments: { labels: string[]; scored: { own: number[]; opp: number[] }; conceded: { own: number[]; opp: number[] } }
  form: { result: 'S' | 'U' | 'N'; opponent: string; score: string; home: boolean }[]
  players: ReportPlayer[]
  positions: PositionStat[]
  withReport: number
  played: number
}

export interface OpponentReportInput {
  own: string
  opponent: string
  league: string
  ownSeason: TeamSeason | null
  oppSeason: TeamSeason
  table: TableRow | null
  games: Game[] // alle Spiele der Liga
  meta: Map<string, PlayerMeta> // Spielerinfos des Gegners (nameKey → Infos)
  today: string
}

export class OpponentReport {
  static readonly MAX_PLAYERS = 18

  static build(i: OpponentReportInput): OpponentReportModel {
    const s = i.oppSeason
    const duels = i.games.filter((g) => (g.home === i.own && g.guest === i.opponent) || (g.home === i.opponent && g.guest === i.own))
    const played = (g: Game) => g.homeGoals != null && g.guestGoals != null
    const cmp = i.ownSeason ? new TeamComparison(i.ownSeason, s) : null
    return {
      own: i.own,
      opponent: i.opponent,
      league: i.league,
      created: i.today,
      table: i.table
        ? { rank: i.table.rank, points: `${i.table.pointsPlus}:${i.table.pointsMinus}`, goals: `${i.table.goalsFor}:${i.table.goalsAgainst}`, played: i.table.played }
        : null,
      nextDuel: OpponentReport.game(duels.find((g) => !played(g)) ?? null),
      duels: duels.filter(played).map((g) => OpponentReport.game(g)!),
      keyPoints: OpponentReport.keyPoints(s, i.meta),
      metrics: cmp ? cmp.metrics() : [],
      race: cmp ? cmp.pointsRace() : { own: [], opp: TeamComparison.points(s) },
      segments: {
        labels: SEGMENT_LABELS,
        scored: cmp ? cmp.segments('for') : { own: [], opp: s.segmentsFor.map((v) => avg(v, s.withReport)) },
        conceded: cmp ? cmp.segments('against') : { own: [], opp: s.segmentsAgainst.map((v) => avg(v, s.withReport)) },
      },
      form: s.form.map((r) => ({ result: r.result, opponent: r.opponent, score: `${r.goalsFor}:${r.goalsAgainst}`, home: r.side === 'home' })),
      players: s.players.slice(0, OpponentReport.MAX_PLAYERS).map((p) => {
        const m = i.meta.get(p.key) ?? i.meta.get(nameKey(p.name))
        const tags = [m?.u21 && 'U21', m?.youth && 'Jugend', m?.throwingHand === 'links' && 'Linkshand'].filter((t): t is string => !!t)
        return {
          nr: p.nr,
          name: p.name,
          position: m?.position ?? null,
          tags,
          games: p.games,
          goals: p.goals,
          perGame: avg(p.goals, p.games),
          sevenM: p.sevenMAttempts ? `${p.sevenMGoals}/${p.sevenMAttempts}` : '–',
          twoMin: p.twoMin,
          disq: p.disq,
          notes: m?.notes?.trim() || null,
        }
      }),
      positions: PositionStats.compute(s.players, i.meta).filter((p) => p.goals > 0),
      withReport: s.withReport,
      played: s.played,
    }
  }

  /** Die wichtigsten Auffälligkeiten des Gegners in Sätzen (für „Auf einen Blick“) */
  static keyPoints(s: TeamSeason, meta: Map<string, PlayerMeta>): string[] {
    const points: string[] = []
    const n = s.withReport
    points.push(`Bilanz ${s.won}-${s.draw}-${s.lost} (Heim ${s.home.won}-${s.home.draw}-${s.home.lost}, auswärts ${s.away.won}-${s.away.draw}-${s.away.lost}), ${de(avg(s.goalsFor, s.played))}:${de(avg(s.goalsAgainst, s.played))} Tore pro Spiel.`)

    const top = s.players.slice(0, 3).filter((p) => p.goals > 0)
    const total = s.players.reduce((sum, p) => sum + p.goals, 0)
    if (top.length) {
      const names = top.map((p) => {
        const pos = meta.get(p.key)?.position
        return `${p.name} (${p.nr ? `#${p.nr}, ` : ''}${pos ? `${pos}, ` : ''}${p.goals} Tore)`
      })
      points.push(`Gefährlichste Werfer:innen: ${names.join(', ')} – zusammen ${pct(top.reduce((a, p) => a + p.goals, 0), total) ?? 0} % der Tore.`)
    }

    const shooters = [...s.players].filter((p) => p.sevenMAttempts > 0).sort((a, b) => b.sevenMAttempts - a.sevenMAttempts).slice(0, 2)
    if (shooters.length) {
      points.push(`7m: Quote ${pct(s.sevenMGoals, s.sevenMAttempts) ?? '–'} % (${s.sevenMGoals}/${s.sevenMAttempts}); Schütz:innen ${shooters.map((p) => `${p.name} ${p.sevenMGoals}/${p.sevenMAttempts}`).join(', ')}.`)
    }

    if (n) {
      const diff = s.segmentsFor.map((f, i) => f - (s.segmentsAgainst[i] ?? 0))
      const best = diff.indexOf(Math.max(...diff))
      const worst = diff.indexOf(Math.min(...diff))
      if (best !== worst) {
        points.push(`Stärkste Phase ${SEGMENT_LABELS[best]} (${OpponentReport.signed(avg(diff[best]!, n))} pro Spiel), schwächste ${SEGMENT_LABELS[worst]} (${OpponentReport.signed(avg(diff[worst]!, n))}).`)
      }
      const firstHalf = avg(s.halftimeFor - s.halftimeAgainst, s.played)
      const secondHalf = avg(s.goalsFor - s.halftimeFor - (s.goalsAgainst - s.halftimeAgainst), s.played)
      points.push(`Halbzeiten im Schnitt: 1. HZ ${OpponentReport.signed(firstHalf)}, 2. HZ ${OpponentReport.signed(secondHalf)}.`)
      points.push(`${de(avg(s.twoMin, n))} Zeitstrafen pro Spiel (Gegner ${de(avg(s.twoMinAgainst, n))}); Überzahl ${s.goalsPowerplay}:${s.concededPowerplay}, Unterzahl ${s.goalsShorthanded}:${s.concededShorthanded} Tore.`)
    }

    const x = s.more
    if (x) {
      const r = (v: { won: number; draw: number; lost: number }) => `${v.won}-${v.draw}-${v.lost}`
      const g = (v: { won: number; draw: number; lost: number }) => v.won + v.draw + v.lost
      const parts = [`knappe Spiele (max. 2 Tore) ${r(x.close)}`]
      if (g(x.atHalftime.trailing)) parts.push(`nach Rückstand zur Pause ${r(x.atHalftime.trailing)}`)
      if (g(x.atHalftime.leading)) parts.push(`nach Führung zur Pause ${r(x.atHalftime.leading)}`)
      points.push(`Ergebnisse: ${parts.join(', ')}.`)
      if (x.droughtAvg != null && x.withEvents) {
        points.push(`Im Schnitt ${Math.round(x.droughtAvg / 60)} Minuten längste Torflaute pro Spiel; Läufe ab 4 Toren: ${x.runsFor} eigene, ${x.runsAgainst} gegnerische (${x.withEvents} Spiele).`)
      }
    }

    const lefties = s.players.filter((p) => meta.get(p.key)?.throwingHand === 'links').map((p) => p.name)
    if (lefties.length) points.push(`Linkshänder:innen: ${lefties.join(', ')}.`)
    return points
  }

  static game(g: Game | null): ReportGame | null {
    if (!g) return null
    return {
      date: g.date,
      time: g.time,
      home: g.home,
      guest: g.guest,
      score: g.homeGoals != null && g.guestGoals != null ? `${g.homeGoals}:${g.guestGoals}` : null,
      venue: [g.venue.name, [g.venue.street, [g.venue.postal, g.venue.town].filter(Boolean).join(' ')].filter(Boolean).join(', ')].filter(Boolean).join(', '),
    }
  }

  static positionLabel(p: string | null) {
    return p ? (POSITIONS as Record<string, string>)[p] ?? p : '–'
  }

  static signed(n: number) {
    return n === 0 ? '±0' : `${n > 0 ? '+' : ''}${de(n)}`
  }

  /** Dateiname ohne Sonderzeichen, z. B. Gegneranalyse_SU-Neckarsulm-3_2026-12-19.pdf */
  static fileName(m: Pick<OpponentReportModel, 'opponent' | 'created'>) {
    return `Gegneranalyse_${OpponentReport.slug(m.opponent)}_${m.created}.pdf`
  }

  /** Teamname als Dateinamen-Teil ohne Umlaute und Sonderzeichen */
  static slug(text: string) {
    return text
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/ß/g, 'ss')
      .replace(/[^A-Za-z0-9]+/g, '-')
      .replace(/^-|-$/g, '')
  }
}
