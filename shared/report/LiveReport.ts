// Auswertung einer Live-Erfassung für Spielseite und Spiel-PDF: je Mannschaft Würfe, Werfer:innen,
// Spielverlauf und Torhüter:innen. Eigene Torhüter:innen werden an den Gegnerwürfen gemessen und umgekehrt.
import { GoalkeeperStats, type KeeperLine } from '../shotcharts/GoalkeeperStats'
import { ShotStats, type PlayerShots, type ShotTally } from '../shotcharts/ShotStats'
import { ShotTimeline, type TimelineSegment } from '../shotcharts/ShotTimeline'
import type { Shot, ShotSide } from '../shotcharts/types'

export interface LiveSideReport {
  side: ShotSide
  name: string
  /** Würfe dieser Mannschaft */
  shots: Shot[]
  tally: ShotTally
  /** Tore laut Ergebnis (h4a), falls bekannt */
  actualGoals: number | null
  /** erfasste Tore im Verhältnis zu den tatsächlichen (Prozent) – wie vollständig wurde mitgetippt */
  coverage: number | null
  players: (PlayerShots & { name: string | null })[]
  timeline: TimelineSegment[]
  /** Torhüter:innen dieser Mannschaft (gegen die Würfe der anderen) */
  keepers: (KeeperLine & { name: string | null })[]
  /** alle Würfe auf das Tor dieser Mannschaft zusammen */
  keeperTotal: KeeperLine
}

export interface LiveReportModel {
  hasShots: boolean
  own: LiveSideReport
  opp: LiveSideReport
}

export interface LiveReportInput {
  shots: Shot[]
  own: string
  opp: string
  ownRoster: Map<string, string>
  oppRoster: Map<string, string>
  /** tatsächliche Tore (Ergebnis), falls das Spiel gespielt ist */
  ownGoals?: number | null
  oppGoals?: number | null
}

export class LiveReport {
  static build(i: LiveReportInput): LiveReportModel {
    const own = ShotStats.side(i.shots, 'own')
    const opp = ShotStats.side(i.shots, 'opp')
    return {
      hasShots: i.shots.length > 0,
      own: LiveReport.side('own', i.own, own, opp, i.ownRoster, i.ownGoals ?? null),
      opp: LiveReport.side('opp', i.opp, opp, own, i.oppRoster, i.oppGoals ?? null),
    }
  }

  /** Würfe mit Torhüter-Angabe vorhanden? */
  static hasKeepers(shots: Shot[]) {
    return shots.some((s) => s.gk)
  }

  private static side(side: ShotSide, name: string, mine: Shot[], against: Shot[], roster: Map<string, string>, actual: number | null): LiveSideReport {
    const tally = ShotStats.tally(mine)
    return {
      side,
      name,
      shots: mine,
      tally,
      actualGoals: actual,
      coverage: actual ? Math.min(100, Math.round((tally.goals / actual) * 100)) : null,
      players: ShotStats.byPlayer(mine).map((p) => ({ ...p, name: roster.get(p.nr) ?? null })),
      timeline: ShotTimeline.timed(mine) ? ShotTimeline.segments(mine) : [],
      keepers: GoalkeeperStats.byKeeper(against).map((k) => ({ ...k, name: k.nr ? (roster.get(k.nr) ?? null) : null })),
      keeperTotal: GoalkeeperStats.all(against),
    }
  }
}
