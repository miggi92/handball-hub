// Spielzug als Text zum Weitergeben (gleiches Format wie der Prototyp „Spielzug-Taktiktafel"). Eingefügtes wird streng geprüft.
import { PlayFormations } from './PlayFormations'
import { PlaySteps } from './PlaySteps'
import type { BallSpot, CourtPoint, Defense, PieceId, PlayStep } from './types'

export class PlayText {
  static readonly PREFIX = 'TRAINERBANK-SPIELZUG'

  static write(play: { name: string; steps: PlayStep[]; otherSteps?: PlayStep[] | null }) {
    return `${PlayText.PREFIX} ${JSON.stringify({ name: play.name, steps: play.steps, ...(play.otherSteps ? { other: play.otherSteps } : {}) })}`
  }

  static read(text: string): { name: string | null; defense: Defense; steps: PlayStep[]; otherSteps?: PlayStep[] } {
    const start = text.indexOf('{')
    const end = text.lastIndexOf('}')
    let raw: { name?: unknown; steps?: unknown; other?: unknown }
    try {
      if (!text.includes(PlayText.PREFIX)) throw new Error()
      raw = JSON.parse(text.slice(start, end + 1))
    } catch {
      throw new Error('Das ist kein kopierter Spielzug.')
    }
    const steps = PlayText.list(raw.steps)
    const name = typeof raw.name === 'string' ? raw.name.trim().slice(0, 60) : ''
    return { name: name || null, defense: PlayFormations.guess(steps[0]!), steps, ...(raw.other ? { otherSteps: PlayText.list(raw.other) } : {}) }
  }

  private static list(raw: unknown): PlayStep[] {
    if (!Array.isArray(raw) || !raw.length || raw.length > PlaySteps.MAX) throw new Error('Der Spielzug ist unvollständig.')
    const steps = raw.map(PlayText.step)
    const ids = Object.keys(steps[0]!.p).sort().join()
    if (steps.some((s) => Object.keys(s.p).sort().join() !== ids)) throw new Error('Der Spielzug ist unvollständig.')
    return steps
  }

  private static step(s: any): PlayStep {
    const p: Record<PieceId, CourtPoint> = {}
    for (const [id, q] of Object.entries(s?.p ?? {})) {
      if (!PlayFormations.isAttacker(id) && !/^(D[1-6]|TW)$/.test(id)) continue
      p[id] = PlayText.point(q)
    }
    if (PlayFormations.ATTACKERS.some((a) => !p[a])) throw new Error('Der Spielzug ist unvollständig.')
    const b: BallSpot = s.b === 'tor' || PlayFormations.isAttacker(s.b) ? s.b : PlayText.point(s.b)
    const c: Record<PieceId, CourtPoint> = {}
    for (const [id, q] of Object.entries(s.c ?? {})) {
      if (!p[id]) continue
      const [x, y] = PlayText.pair(q)
      c[id] = [Math.min(20, Math.max(-20, x)), Math.min(20, Math.max(-20, y))]
    }
    return { p, b, ...(Object.keys(c).length ? { c } : {}), n: typeof s.n === 'string' ? s.n.slice(0, 120) : '' }
  }

  private static point(q: unknown): CourtPoint {
    return PlaySteps.clamp(PlayText.pair(q))
  }

  private static pair(q: unknown): CourtPoint {
    if (!Array.isArray(q) || q.length !== 2 || !q.every((v) => typeof v === 'number' && Number.isFinite(v))) throw new Error('Der Spielzug ist unvollständig.')
    return q as CourtPoint
  }
}
