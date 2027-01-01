// Spielzug bearbeiten. Alle Methoden liefern neue Schritte und lassen die alten unverändert (einfaches Rückgängig).
import type { BallSpot, CourtPoint, PieceId, PlayAction, PlayStep } from './types'

export class PlaySteps {
  static readonly MAX = 40
  /** nutzbare Tiefe ab Torlinie: Platz für Anlauf und hohe Einläufer hinter dem Rückraum */
  static readonly DEPTH = 17

  static same(a: BallSpot | undefined, b: BallSpot | undefined) {
    return Array.isArray(a) && Array.isArray(b) ? a[0] === b[0] && a[1] === b[1] : a === b
  }

  static clamp([x, y]: CourtPoint): CourtPoint {
    const r = (v: number, lo: number, hi: number) => Math.round(Math.min(hi, Math.max(lo, v)) * 100) / 100
    return [r(x, -10, 10), r(y, 0.4, PlaySteps.DEPTH)]
  }

  /** Position ändern; spätere Schritte ziehen mit, solange die Figur dort noch am selben Platz steht */
  static move(steps: PlayStep[], at: number, id: PieceId, pos: CourtPoint): PlayStep[] {
    const old = steps[at]!.p[id]
    const to = PlaySteps.clamp(pos)
    return PlaySteps.carry(steps, at, (s) => PlaySteps.same(s.p[id], old), (s) => ({ ...s, p: { ...s.p, [id]: to } }))
  }

  static ball(steps: PlayStep[], at: number, spot: BallSpot): PlayStep[] {
    const old = steps[at]!.b
    return PlaySteps.carry(steps, at, (s) => PlaySteps.same(s.b, old), (s) => ({ ...s, b: spot }))
  }

  /** Laufweg zu diesem Schritt als Bogen; null = gerade */
  static bend(steps: PlayStep[], at: number, id: PieceId, bend: CourtPoint | null): PlayStep[] {
    return steps.map((s, i) => {
      if (i !== at) return s
      const { c, ...rest } = s
      const next = Object.fromEntries(Object.entries({ ...c, [id]: bend }).filter(([, v]) => v)) as Record<PieceId, CourtPoint>
      return Object.keys(next).length ? { ...rest, c: next } : rest
    })
  }

  static note(steps: PlayStep[], at: number, n: string): PlayStep[] {
    return steps.map((s, i) => (i === at ? { ...s, n } : s))
  }

  /** Schritt hinter `at` einfügen; null, wenn der Ball schon im Tor ist oder zu viele Schritte da sind */
  static add(steps: PlayStep[], at: number): PlayStep[] | null {
    const cur = steps[at]!
    if (cur.b === 'tor' || steps.length >= PlaySteps.MAX) return null
    return [...steps.slice(0, at + 1), { p: { ...cur.p }, b: cur.b, n: '' }, ...steps.slice(at + 1)]
  }

  static remove(steps: PlayStep[], at: number): PlayStep[] {
    return at > 0 ? steps.filter((_, i) => i !== at) : steps
  }

  /**
   * Aktion ausführen. Was nacheinander passieren muss, kommt von selbst in einen neuen Schritt:
   * zweiter Lauf desselben Spielers, zweiter Pass, Lauf nach dem Fangen, Pass/Wurf nach einem Lauf mit Ball.
   */
  static act(steps: PlayStep[], at: number, id: PieceId, action: PlayAction): { steps: PlayStep[]; at: number } | null {
    const cur = steps[at]!
    const prev = steps[at - 1]
    if (prev) {
      const moved = (who: BallSpot) => typeof who === 'string' && !!cur.p[who] && !PlaySteps.same(prev.p[who], cur.p[who])
      const passed = !PlaySteps.same(prev.b, cur.b)
      const movers = [id, ...Object.keys(action.also ?? {})]
      const next = (action.pos && (movers.some((m) => m !== 'tor' && moved(m as BallSpot)) || (passed && cur.b === id))) || (action.ball && (passed || moved(cur.b)))
      // Ball schon im Tor: ein anderer Abschluss ersetzt den Wurf, alles andere geht nicht mehr
      if (cur.b === 'tor') {
        if (action.pos) return null
      } else if (next) {
        const added = PlaySteps.add(steps, at)
        if (!added) return null
        steps = added
        at++
      }
    }
    if (action.pos) steps = PlaySteps.bend(PlaySteps.move(steps, at, id, action.pos), at, id, action.bend ?? null)
    for (const [who, pos] of Object.entries(action.also ?? {})) steps = PlaySteps.bend(PlaySteps.move(steps, at, who, pos), at, who, null)
    if (action.ball) steps = PlaySteps.ball(steps, at, action.ball)
    return { steps, at }
  }

  /** Spielzug auf die andere Seite spiegeln (RL ↔ RR, LA ↔ RA); eigene Ansagen entfallen, sie nennen die alten Positionen */
  static mirror(steps: PlayStep[]): PlayStep[] {
    const other: Record<PieceId, PieceId> = { LA: 'RA', RA: 'LA', RL: 'RR', RR: 'RL' }
    const flip = ([x, y]: CourtPoint): CourtPoint => [x ? -x : 0, y]
    const swap = (r: Record<PieceId, CourtPoint>) => Object.fromEntries(Object.entries(r).map(([id, q]) => [other[id] ?? id, flip(q)]))
    return steps.map((s) => ({
      p: swap(s.p),
      ...(s.c ? { c: swap(s.c) } : {}),
      b: Array.isArray(s.b) ? flip(s.b) : ((other[s.b] ?? s.b) as BallSpot),
      n: '',
    }))
  }

  private static carry(steps: PlayStep[], at: number, still: (s: PlayStep) => boolean, change: (s: PlayStep) => PlayStep) {
    let end = at
    while (end < steps.length && still(steps[end]!)) end++
    return steps.map((s, i) => (i >= at && i < end ? change(s) : s))
  }
}
