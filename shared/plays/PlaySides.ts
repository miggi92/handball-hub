// Linke und rechte Seite eines Spielzugs: Ein Spielzug wird einmal angelegt, die andere Seite entsteht durch Spiegeln.
import { PlayFormations } from './PlayFormations'
import { PlayReader } from './PlayReader'
import { PlaySteps } from './PlaySteps'
import type { BallSpot, CourtPoint, PieceId, PlayStep } from './types'

export type PlaySide = 'links' | 'rechts'

export class PlaySides {
  private static readonly OTHER: Record<string, string> = { LA: 'RA', RA: 'LA', RL: 'RR', RR: 'RL' }

  /** Schritte der anderen Seite (RL ↔ RR, LA ↔ RA, links ↔ rechts); zweimal gespiegelt = Original */
  static mirror(steps: PlayStep[]): PlayStep[] {
    const swap = (r: Record<PieceId, CourtPoint>) => Object.fromEntries(Object.entries(r).map(([id, q]) => [PlaySides.OTHER[id] ?? id, PlaySides.flip(q)]))
    return steps.map((s) => ({
      p: swap(s.p),
      ...(s.c ? { c: swap(s.c) } : {}),
      b: Array.isArray(s.b) ? PlaySides.flip(s.b) : ((PlaySides.OTHER[s.b] ?? s.b) as BallSpot),
      n: PlaySides.text(s.n),
    }))
  }

  /** Positionen und Seitenangaben in eigenen Texten tauschen: „RL nach links" → „RR nach rechts" */
  static text(t: string): string {
    return t
      .replace(/\b(LA|RA|RL|RR)\b/g, (id) => PlaySides.OTHER[id]!)
      .replace(/\b(link|recht)(s|e[nrms]?)\b/gi, (_, side: string, end: string) => {
        const to = side.toLowerCase() === 'link' ? 'recht' : 'link'
        if (side === side.toUpperCase()) return to.toUpperCase() + end
        return (side[0] === side[0]!.toUpperCase() ? to[0]!.toUpperCase() + to.slice(1) : to) + end
      })
  }

  /** Seite, auf der der Spielzug beginnt: erster deutlicher Lauf, sonst erster Pass nach außen */
  static of(steps: PlayStep[]): PlaySide {
    for (let i = 1; i < steps.length; i++) {
      const runs = PlayFormations.ATTACKERS.map((id) => ({ id, a: steps[i - 1]!.p[id]!, b: steps[i]!.p[id]! }))
        .map((r) => ({ ...r, way: PlayReader.distance(r.a, r.b), side: PlaySides.position(r.id) || Math.sign(Math.round((r.b[0] - r.a[0]) * 2)) }))
        .filter((r) => r.way >= PlayReader.MIN && r.side)
        .sort((x, y) => y.way - x.way)
      if (runs[0]) return runs[0].side < 0 ? 'links' : 'rechts'
    }
    const pass = steps.map((s) => (typeof s.b === 'string' ? PlaySides.position(s.b) : 0)).find((v) => v)
    return pass === 1 ? 'rechts' : 'links'
  }

  /** Schritte für die Ansicht: andere Seite mit eigener Version oder gespiegelt */
  static view(play: { steps: PlayStep[]; otherSteps?: PlayStep[] | null }, other: boolean): PlayStep[] {
    return other ? (play.otherSteps ?? PlaySides.mirror(play.steps)) : play.steps
  }

  private static position(id: string): number {
    return id === 'LA' || id === 'RL' ? -1 : id === 'RA' || id === 'RR' ? 1 : 0
  }

  private static flip([x, y]: CourtPoint): CourtPoint {
    return PlaySteps.same([x, y], [0, y]) ? [0, y] : [-x, y]
  }
}
