// Fertige Spielzüge als Startpunkt für eigene
import { PlayFormations } from './PlayFormations'
import type { Attacker, BallSpot, CourtPoint, Defense, PieceId, PlayStep } from './types'

export class PlayTemplates {
  static readonly NAMES = ['Jugo'] as const

  static create(_name: (typeof PlayTemplates.NAMES)[number]): { defense: Defense; steps: PlayStep[] } {
    const first = PlayFormations.start('6:0')
    // KM steht schon in der Lücke und hält den rechten Innenblock nach außen
    Object.assign(first.p, { KM: [1.52, 6.63], D4: [3.03, 6.49] } satisfies Record<PieceId, CourtPoint>)
    return {
      defense: '6:0',
      steps: PlayTemplates.build(first, [
        [{ RM: [-3.2, 9.6], D2: [-4, 7.2] }, 'RM'],
        [{ RL: [-3.59, 12.7] }, 'RR'],
        [{ RL: [0.11, 10.88], RM: [-6.52, 10.54] }, 'RL'],
        [{}, 'tor'],
      ]),
    }
  }

  private static build(first: PlayStep, moves: [Partial<Record<Attacker | PieceId, CourtPoint>>, BallSpot][]): PlayStep[] {
    const steps = [first]
    for (const [p, b] of moves) steps.push({ p: { ...steps.at(-1)!.p, ...(p as Record<PieceId, CourtPoint>) }, b, n: '' })
    return steps
  }
}
