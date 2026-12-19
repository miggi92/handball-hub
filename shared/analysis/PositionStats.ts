import { POSITIONS, POSITION_KEYS } from './positions'
import type { PlayerLine, PlayerMeta, PositionStat } from './types'

/** Tore nach Spielposition – Positionen kommen aus den vom Trainer gepflegten Spielerdaten. */
export class PositionStats {
  static compute(players: Pick<PlayerLine, 'key' | 'goals' | 'fieldGoals' | 'sevenMGoals'>[], meta: Map<string, PlayerMeta>): PositionStat[] {
    const out = new Map<string, PositionStat>()
    for (const p of players) {
      const pos = meta.get(p.key)?.position ?? 'unbekannt'
      if (!out.has(pos))
        out.set(pos, {
          position: pos,
          label: pos === 'unbekannt' ? 'Position unbekannt' : POSITIONS[pos],
          goals: 0,
          fieldGoals: 0,
          sevenMGoals: 0,
          players: 0,
        })
      const o = out.get(pos)!
      o.goals += p.goals
      o.fieldGoals += p.fieldGoals
      o.sevenMGoals += p.sevenMGoals
      o.players++
    }
    const order: string[] = [...POSITION_KEYS, 'unbekannt']
    return [...out.values()]
      .filter((o) => o.goals || o.position !== 'unbekannt')
      .sort((a, b) => order.indexOf(a.position) - order.indexOf(b.position))
  }
}
