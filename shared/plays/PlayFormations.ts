// Grundaufstellungen von Angriff und Abwehr
import type { Attacker, CourtPoint, Defense, PieceId, PlayStep } from './types'

export class PlayFormations {
  static readonly ATTACKERS: readonly Attacker[] = ['LA', 'RL', 'RM', 'RR', 'RA', 'KM']
  static readonly DEFENSES: readonly Defense[] = ['6:0', '5:1', '3:2:1', 'ohne']

  private static readonly LINES: Record<Defense, CourtPoint[]> = {
    '6:0': [[-7.6, 2.6], [-5, 5.7], [-1.7, 6.7], [1.7, 6.7], [5, 5.7], [7.6, 2.6]],
    '5:1': [[-7.6, 2.6], [-4.3, 6.1], [0, 6.7], [4.3, 6.1], [7.6, 2.6], [0, 9.2]],
    '3:2:1': [[-6.3, 4.7], [0, 6.7], [6.3, 4.7], [-4, 8], [4, 8], [0, 9.6]],
    ohne: [],
  }

  static isAttacker(id: unknown): id is Attacker {
    return PlayFormations.ATTACKERS.includes(id as Attacker)
  }

  static home(id: Attacker, defense: Defense): CourtPoint {
    const spots: Record<Attacker, CourtPoint> = {
      LA: [-9, 2.2],
      RL: [-6, 10],
      RM: [0, 11.8],
      RR: [6, 10],
      RA: [9, 2.2],
      KM: defense === '6:0' || defense === 'ohne' ? [0, 8.2] : [2, 7.9],
    }
    return spots[id]
  }

  static start(defense: Defense): PlayStep {
    const p: Record<PieceId, CourtPoint> = {}
    for (const a of PlayFormations.ATTACKERS) p[a] = PlayFormations.home(a, defense)
    const line = PlayFormations.LINES[defense]
    line.forEach(([x, y], i) => (p[`D${i + 1}`] = [x, y]))
    if (line.length) p.TW = [0, 1.2]
    return { p, b: 'RM', n: '' }
  }

  /** Neuer Spielzug: Startaufstellung und ein leerer erster Schritt */
  static create(defense: Defense): PlayStep[] {
    return [PlayFormations.start(defense), PlayFormations.start(defense)]
  }

  /** Abwehrformation einer Aufstellung erkennen (für eingefügte Spielzüge) */
  static guess(step: PlayStep): Defense {
    const own = Object.keys(step.p).filter((id) => id.startsWith('D'))
    if (!own.length) return 'ohne'
    const cost = (d: Defense) =>
      own.reduce((sum, id) => sum + Math.min(...PlayFormations.LINES[d].map((l) => Math.hypot(l[0] - step.p[id]![0], l[1] - step.p[id]![1]))), 0)
    return PlayFormations.DEFENSES.filter((d) => d !== 'ohne').reduce((best, d) => (cost(d) < cost(best) ? d : best))
  }
}
