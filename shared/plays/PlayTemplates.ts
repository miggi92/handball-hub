// Standardspielzüge zum Übernehmen. Aufgeschrieben für „links"; rechts entsteht durch Spiegeln.
import { PlayFormations } from './PlayFormations'
import { PlaySteps } from './PlaySteps'
import type { BallSpot, CourtPoint, Defense, PieceId, PlayStep } from './types'

export type PlaySide = 'links' | 'rechts'
type Move = [moves: Record<PieceId, CourtPoint>, ball: BallSpot, curves?: Record<PieceId, CourtPoint>]

interface Template {
  key: string
  title: string
  /** Ablauf in einem Satz, ohne Seitenangabe */
  hint: string
  defense: Defense
  /** Abweichungen von der Grundaufstellung */
  start?: Record<PieceId, CourtPoint>
  moves: Move[]
}

// Auftakt des Jugo (Leerkreuz), aus einem Spielzug des Trainers: KM steht in der Lücke und hält den Innenblock nach außen
const JUGO_START: Record<PieceId, CourtPoint> = { KM: [1.52, 6.63], D4: [3.03, 6.49] }
const JUGO_OPENING: Move[] = [
  [{ RM: [-3.2, 9.6], D2: [-4, 7.2] }, 'RM'],
  [{ RL: [-3.59, 12.7] }, 'RR', { RL: [-0.6, 0.5] }],
]
const jugoCross = (ball: 'RL' | 'RM'): Move => [{ RL: [0.11, 10.88], RM: [-6.52, 10.54] }, ball, { RL: [0.5, 0.5] }]

export class PlayTemplates {
  static readonly LIST: readonly Template[] = [
    {
      key: 'jugo',
      title: 'Jugo (Leerkreuz)',
      hint: 'Mitte passt zur anderen Seite, Halb kreuzt ohne Ball dahinter und bekommt den Rückpass.',
      defense: '6:0',
      start: JUGO_START,
      moves: [...JUGO_OPENING, jugoCross('RL'), [{}, 'tor']],
    },
    {
      key: 'jugo-direkt',
      title: 'Jugo, direkt auf Mitte',
      hint: 'Alle warten auf den kreuzenden Halb, der Pass geht aber auf die Mitte außen.',
      defense: '6:0',
      start: JUGO_START,
      moves: [...JUGO_OPENING, jugoCross('RM'), [{ RM: [-4.9, 9] }, 'RM'], [{}, 'tor']],
    },
    {
      key: 'jugo-parallel',
      title: 'Jugo mit Parallelpass',
      hint: 'Halb stößt ins Zentrum, bindet den Innenblock und legt auf die Mitte außen ab.',
      defense: '6:0',
      start: JUGO_START,
      moves: [
        ...JUGO_OPENING,
        jugoCross('RL'),
        [{ RL: [-0.1, 9.1], D3: [-0.9, 7.5] }, 'RL'],
        [{}, 'RM'],
        [{ RM: [-4.9, 9] }, 'RM'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'jugo-kreis',
      title: 'Jugo mit Kreisanspiel',
      hint: 'Halb stößt, der Innenblock tritt heraus, der Ball geht an den Kreis.',
      defense: '6:0',
      start: JUGO_START,
      moves: [
        ...JUGO_OPENING,
        jugoCross('RL'),
        [{ RL: [0.1, 9.3], D3: [-0.6, 7.9], KM: [0.8, 6.8] }, 'RL'],
        [{}, 'KM'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'kreuzung',
      title: 'Kreuzung Mitte/Halb',
      hint: 'Mitte zieht mit Ball nach außen, Halb kreuzt dahinter, Kreis sperrt.',
      defense: '6:0',
      moves: [
        [{ RM: [-3.2, 9.8] }, 'RM'],
        [{ RL: [-0.5, 11.2], KM: [0.3, 7.15] }, 'RL', { RL: [0, 0.9] }],
        [{ RL: [-0.9, 9.1] }, 'RL'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'doppelkreuzung',
      title: 'Doppelkreuzung',
      hint: 'Mitte kreuzt mit Halb, der kreuzt gleich weiter mit der anderen Seite.',
      defense: '6:0',
      moves: [
        [{ RM: [-3.2, 9.8] }, 'RM'],
        [{ RL: [0.2, 11] }, 'RL', { RL: [0, 0.9] }],
        [{ RL: [3.2, 9.8] }, 'RL'],
        [{ RR: [0.3, 11.3], KM: [-0.3, 7.15] }, 'RR', { RR: [0, 0.9] }],
        [{ RR: [0.9, 9.2] }, 'RR'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'einlaeufer',
      title: 'Einläufer Außen',
      hint: 'Außen läuft an den Kreis ein, der Ball wandert auf die andere Seite.',
      defense: '6:0',
      moves: [
        [{}, 'RL'],
        [{ LA: [-3.4, 7.6] }, 'RM', { LA: [-0.7, 0.8] }],
        [{}, 'RR'],
        [{ RR: [4.4, 8.9] }, 'RR'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'hoher-einlaeufer',
      title: 'Hoher Einläufer',
      hint: 'Außen kommt hinter dem Rückraum hoch und bekommt den Ball im vollen Lauf.',
      defense: '6:0',
      moves: [
        [{ RM: [-1.6, 9.8], LA: [-3.6, 14.4] }, 'RR', { LA: [-1.8, 1] }],
        [{ LA: [2.2, 11.6], KM: [0.3, 7.15] }, 'LA', { LA: [0.2, 1.1] }],
        [{ LA: [2.8, 9.1] }, 'LA'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'uebergang',
      title: 'Übergang Mitte',
      hint: 'Mitte geht als zweiter Kreisläufer an den Kreis und wird dort angespielt.',
      defense: '5:1',
      moves: [
        [{}, 'RR'],
        [{ RM: [-2.2, 7.3] }, 'RL'],
        [{ RL: [-4.6, 8.9] }, 'RL'],
        [{}, 'RM'],
        [{}, 'tor'],
      ],
    },
    {
      key: 'absetzen',
      title: 'Absetzen Kreis',
      hint: 'Halb stößt und zieht den Abwehrspieler heraus, Kreis setzt sich in die Lücke ab.',
      defense: '6:0',
      moves: [
        [{}, 'RL'],
        [{ RL: [-4.6, 8.9], D3: [-3.1, 7.9], KM: [-1.1, 7.1] }, 'RL'],
        [{}, 'KM'],
        [{}, 'tor'],
      ],
    },
  ]

  static create(key: string, side: PlaySide = 'links'): { defense: Defense; steps: PlayStep[] } {
    const t = PlayTemplates.LIST.find((x) => x.key === key)
    if (!t) throw new Error(`Unbekannter Standardspielzug: ${key}`)
    const first = PlayFormations.start(t.defense)
    Object.assign(first.p, t.start)
    const steps = [first]
    for (const [p, b, c] of t.moves) steps.push({ p: { ...steps.at(-1)!.p, ...p }, b, ...(c ? { c } : {}), n: '' })
    return { defense: t.defense, steps: side === 'links' ? steps : PlaySteps.mirror(steps) }
  }
}
