// Auswertung digitaler Würfe: je Spieler:in und je Zone (wer wirft von wo, wohin, wie erfolgreich).
import { ShotGeometry } from './ShotGeometry'
import type { GoalZone, Shot, ShotZone } from './types'

export interface ShotTally {
  shots: number
  goals: number
  quote: number | null // Prozent, nur über Würfe mit bekanntem Ergebnis
  /** Würfe ohne Ergebnis (Bogen ohne Unterscheidung Tor/kein Tor) */
  open: number
}

export interface PlayerShots extends ShotTally {
  nr: string
  zones: Partial<Record<ShotZone, ShotTally>>
  /** häufigste Wurfzone (nach Anzahl Würfe) */
  mainZone: ShotZone | null
  /** häufigste Torecke bei Treffern */
  mainCorner: GoalZone | null
  sevenM: ShotTally
}

export class ShotStats {
  /** Würfe einer Seite; ohne Angabe zählt ein Wurf als Gegnerwurf (ältere Wurfbilder) */
  static side(shots: Shot[], side: 'own' | 'opp'): Shot[] {
    return shots.filter((s) => (s.side ?? 'opp') === side)
  }

  static tally(shots: Shot[]): ShotTally {
    const goals = shots.filter((s) => s.result === 'goal').length
    const open = shots.filter((s) => s.result === 'unknown').length
    const known = shots.length - open
    return { shots: shots.length, goals, quote: known ? Math.round((goals / known) * 100) : null, open }
  }

  /** Je Rückennummer, meiste Tore zuerst */
  static byPlayer(shots: Shot[]): PlayerShots[] {
    const groups = new Map<string, Shot[]>()
    for (const s of shots) groups.set(s.nr, [...(groups.get(s.nr) ?? []), s])
    return [...groups.entries()]
      .map(([nr, list]) => {
        const field = list.filter((s) => !s.sevenM)
        return {
          nr,
          ...ShotStats.tally(list),
          zones: ShotStats.byZone(list),
          mainZone: ShotStats.most(field.map((s) => ShotGeometry.zone(s))),
          mainCorner: ShotStats.most(
            list.filter((s) => s.result === 'goal').map((s) => ShotGeometry.goalZone(s)).filter((z): z is GoalZone => !!z && z !== 'vorbei'),
          ),
          sevenM: ShotStats.tally(list.filter((s) => s.sevenM)),
        }
      })
      .sort((a, b) => b.goals - a.goals || b.shots - a.shots || Number(a.nr) - Number(b.nr))
  }

  static byZone(shots: Shot[]): Partial<Record<ShotZone, ShotTally>> {
    const out: Partial<Record<ShotZone, ShotTally>> = {}
    const groups = new Map<ShotZone, Shot[]>()
    for (const s of shots) {
      const z = ShotGeometry.zone(s)
      groups.set(z, [...(groups.get(z) ?? []), s])
    }
    for (const [z, list] of groups) out[z] = ShotStats.tally(list)
    return out
  }

  /** Treffer je Torecke (3×3), z. B. für eine Heatmap */
  static corners(shots: Shot[]): Partial<Record<GoalZone, number>> {
    const out: Partial<Record<GoalZone, number>> = {}
    for (const s of shots) {
      if (s.result !== 'goal') continue
      const z = ShotGeometry.goalZone(s)
      if (z && z !== 'vorbei') out[z] = (out[z] ?? 0) + 1
    }
    return out
  }

  /** Rückennummer -> Name aus der Saison (bei doppelter Nummer: zuletzt gesehen) */
  static roster(players: { name: string; numbers: string[]; lastSeen: string }[]): Map<string, string> {
    const out = new Map<string, { name: string; lastSeen: string }>()
    for (const p of players) {
      for (const nr of p.numbers) {
        const prev = out.get(nr)
        if (!prev || p.lastSeen > prev.lastSeen) out.set(nr, { name: p.name, lastSeen: p.lastSeen })
      }
    }
    return new Map([...out].map(([nr, v]) => [nr, v.name]))
  }

  private static most<T extends string>(items: T[]): T | null {
    const counts = new Map<T, number>()
    for (const i of items) counts.set(i, (counts.get(i) ?? 0) + 1)
    let best: T | null = null
    for (const [k, v] of counts) if (best == null || v > counts.get(best)!) best = k
    return best
  }
}
