// Laufweg von a nach b, gerade oder als Bogen (quadratische Bézierkurve).
// bend = Abstand der Wegmitte von der geraden Linie; so bleibt der Bogen erhalten, wenn Start oder Ziel verschoben werden.
import type { CourtPoint } from './types'

export class PlayPath {
  /** kleinere Bögen gelten als gerade (rastet beim Ziehen ein) */
  static readonly SNAP = 0.4

  constructor(
    private readonly a: CourtPoint,
    private readonly b: CourtPoint,
    private readonly bend: CourtPoint = [0, 0],
  ) {}

  private get control(): CourtPoint {
    return [(this.a[0] + this.b[0]) / 2 + 2 * this.bend[0], (this.a[1] + this.b[1]) / 2 + 2 * this.bend[1]]
  }

  /** Punkt auf dem Weg, t = 0 (Start) … 1 (Ziel) */
  at(t: number): CourtPoint {
    const c = this.control
    const f = (i: 0 | 1) => (1 - t) ** 2 * this.a[i] + 2 * t * (1 - t) * c[i] + t ** 2 * this.b[i]
    return [f(0), f(1)]
  }

  /** Bogen, dessen Mitte durch den Punkt via geht; null = gerade */
  static bendThrough(a: CourtPoint, b: CourtPoint, via: CourtPoint): CourtPoint | null {
    const r = (v: number) => Math.round(v * 100) / 100
    const bend: CourtPoint = [r(via[0] - (a[0] + b[0]) / 2), r(via[1] - (a[1] + b[1]) / 2)]
    return Math.hypot(...bend) < PlayPath.SNAP ? null : bend
  }

  /** SVG-Pfeil, der `cut` Meter vor dem Ziel endet; null, wenn der Weg dafür zu kurz ist */
  arrow(cut: number): { line: string; head: string } | null {
    const left = (t: number) => Math.hypot(this.at(t)[0] - this.b[0], this.at(t)[1] - this.b[1])
    if (left(0) < cut + 0.35) return null
    let t = 1
    while (t > 0 && left(t) < cut) t -= 0.01
    const [x, y] = this.at(t)
    const c = this.control
    // Steuerpunkt des gekürzten Stücks; die Kurve endet in Richtung von dort zum Endpunkt
    const q: CourtPoint = [this.a[0] + (c[0] - this.a[0]) * t, this.a[1] + (c[1] - this.a[1]) * t]
    const d = Math.hypot(x - q[0], y - q[1]) || 1
    const [ux, uy] = [(x - q[0]) / d, (y - q[1]) / d]
    const [h, w] = [0.5, 0.32]
    return {
      line: `M${this.a[0]} ${this.a[1]}Q${q[0]} ${q[1]} ${x} ${y}`,
      head: `M${x - ux * h - uy * w} ${y - uy * h + ux * w}L${x} ${y}L${x - ux * h + uy * w} ${y - uy * h - ux * w}`,
    }
  }
}
