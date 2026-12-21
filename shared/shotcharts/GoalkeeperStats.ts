// Torhüter-Statistik aus erfassten Würfen: Paraden je Torhüter:in, je Wurfzone und je Torecke.
// Gezählt werden nur Würfe aufs Tor (Tor oder gehalten) – Fehlwürfe und geblockte Würfe hat die Torhüter:in nicht bekommen.
import { ShotGeometry } from './ShotGeometry'
import type { GoalZone, Shot, ShotZone } from './types'

export interface SaveTally {
  /** Würfe aufs Tor */
  faced: number
  saves: number
  goals: number
  /** Paradenquote in Prozent */
  quote: number | null
}

export type GoalCorner = Exclude<GoalZone, 'vorbei'>

export const GOAL_CORNERS: GoalCorner[] = [
  'oben-links', 'oben-mitte', 'oben-rechts',
  'mitte-links', 'mitte-mitte', 'mitte-rechts',
  'unten-links', 'unten-mitte', 'unten-rechts',
]

export interface KeeperLine extends SaveTally {
  /** Rückennummer; '' = nicht angegeben */
  nr: string
  sevenM: SaveTally
  zones: Partial<Record<ShotZone, SaveTally>>
  corners: Partial<Record<GoalCorner, SaveTally>>
  /** Wurfzone mit der schwächsten Paradenquote (mind. MIN Würfe) */
  weakZone: ShotZone | null
  /** Torecke mit der schwächsten Paradenquote (mind. MIN Würfe) */
  weakCorner: GoalCorner | null
  /** Torecke mit der besten Paradenquote (mind. MIN Würfe) */
  strongCorner: GoalCorner | null
}

export class GoalkeeperStats {
  /** so viele Würfe braucht eine Zone/Ecke, bevor sie als Stärke/Schwäche gilt */
  static readonly MIN = 3

  static onTarget(shots: Shot[]) {
    return shots.filter((s) => s.result === 'goal' || s.result === 'saved')
  }

  static tally(shots: Shot[]): SaveTally {
    const on = GoalkeeperStats.onTarget(shots)
    const saves = on.filter((s) => s.result === 'saved').length
    return { faced: on.length, saves, goals: on.length - saves, quote: on.length ? Math.round((saves / on.length) * 100) : null }
  }

  /** Gesamt über alle Torhüter:innen (für die Würfe einer Seite) */
  static all(shots: Shot[]): KeeperLine {
    return GoalkeeperStats.line('', shots)
  }

  /** je Torhüter:in, meiste Würfe zuerst; Würfe ohne Angabe unter nr '' */
  static byKeeper(shots: Shot[]): KeeperLine[] {
    const groups = new Map<string, Shot[]>()
    for (const s of GoalkeeperStats.onTarget(shots)) {
      const nr = s.gk ?? ''
      groups.set(nr, [...(groups.get(nr) ?? []), s])
    }
    return [...groups.entries()]
      .map(([nr, list]) => GoalkeeperStats.line(nr, list))
      .sort((a, b) => Number(a.nr === '') - Number(b.nr === '') || b.faced - a.faced)
  }

  private static line(nr: string, shots: Shot[]): KeeperLine {
    const on = GoalkeeperStats.onTarget(shots)
    const zones: Partial<Record<ShotZone, SaveTally>> = {}
    const byZone = new Map<ShotZone, Shot[]>()
    for (const s of on) byZone.set(ShotGeometry.zone(s), [...(byZone.get(ShotGeometry.zone(s)) ?? []), s])
    for (const [z, list] of byZone) zones[z] = GoalkeeperStats.tally(list)

    const corners: Partial<Record<GoalCorner, SaveTally>> = {}
    const byCorner = new Map<GoalCorner, Shot[]>()
    for (const s of on) {
      const c = ShotGeometry.goalZone(s)
      if (c && c !== 'vorbei') byCorner.set(c, [...(byCorner.get(c) ?? []), s])
    }
    for (const [c, list] of byCorner) corners[c] = GoalkeeperStats.tally(list)

    return {
      nr,
      ...GoalkeeperStats.tally(on),
      sevenM: GoalkeeperStats.tally(on.filter((s) => s.sevenM)),
      zones,
      corners,
      weakZone: GoalkeeperStats.pick(zones, 'weak'),
      weakCorner: GoalkeeperStats.pick(corners, 'weak'),
      strongCorner: GoalkeeperStats.pick(corners, 'strong'),
    }
  }

  /** schwächste bzw. stärkste Zone (bei Gleichstand: mehr Würfe zuerst) */
  private static pick<K extends string>(map: Partial<Record<K, SaveTally>>, mode: 'weak' | 'strong'): K | null {
    const list = (Object.entries(map) as [K, SaveTally][]).filter(([, t]) => t.faced >= GoalkeeperStats.MIN && t.quote != null)
    if (!list.length) return null
    list.sort(([, a], [, b]) => (mode === 'weak' ? a.quote! - b.quote! : b.quote! - a.quote!) || b.faced - a.faced)
    // nur nennen, wenn es sich vom Rest unterscheidet
    const [first, second] = list
    if (second && first![1].quote === second[1].quote && first![1].faced === second[1].faced) return null
    return first![0]
  }
}
