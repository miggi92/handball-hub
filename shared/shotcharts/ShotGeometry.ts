// Spielfeld-Geometrie für Wurfbilder: Linien zum Zeichnen (App + PDF) und Einteilung in Zonen.
import type { GoalZone, Shot, ShotZone } from './types'

export interface Point {
  x: number
  y: number
}

export class ShotGeometry {
  /** Sichtbarer Ausschnitt: halbe Feldbreite 10 m, Tiefe 13 m ab Torlinie */
  static readonly HALF_WIDTH = 10
  static readonly DEPTH = 13
  static readonly POST = 1.5 // halbe Torbreite (Tor 3 m × 2 m)
  static readonly SEVEN_M: Point = { x: 0, y: 7 }

  /** Umriss des Torraums (6 m) bzw. der Freiwurflinie (9 m) als Punktliste, links → rechts */
  static arc(radius: number, steps = 24): Point[] {
    const pts: Point[] = []
    const { POST, HALF_WIDTH } = ShotGeometry
    // linker Viertelkreis um den linken Pfosten: von der Torlinie (außen) bis nach vorn
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI - (i / steps) * (Math.PI / 2)
      pts.push({ x: -POST + radius * Math.cos(a), y: radius * Math.sin(a) })
    }
    for (let i = 0; i <= steps; i++) {
      const a = Math.PI / 2 - (i / steps) * (Math.PI / 2)
      pts.push({ x: POST + radius * Math.cos(a), y: radius * Math.sin(a) })
    }
    // an den Seitenlinien abschneiden (9-m-Linie trifft die Seitenlinie)
    return pts
      .filter((p) => Math.abs(p.x) <= HALF_WIDTH)
      .map((p) => ({ x: ShotGeometry.round(p.x), y: ShotGeometry.round(p.y) }))
  }

  /** Abstand zum Tor (nächster Punkt zwischen den Pfosten) */
  static distance(p: Point) {
    const dx = Math.max(0, Math.abs(p.x) - ShotGeometry.POST)
    return Math.hypot(dx, p.y)
  }

  /** Wurfzone aus der Position (Sicht des Angreifers: links = Linksaußen) */
  static zone(s: Pick<Shot, 'x' | 'y' | 'sevenM'>): ShotZone {
    if (s.sevenM) return '7m'
    if (Math.abs(s.x) >= 5 && s.y <= 5) return s.x < 0 ? 'LA' : 'RA'
    if (ShotGeometry.distance(s) < 8) return 'KM'
    if (s.x < -2.5) return 'RL'
    if (s.x > 2.5) return 'RR'
    return 'RM'
  }

  /** Torecke in 3×3 Feldern */
  static goalZone(s: Pick<Shot, 'gx' | 'gy'>): GoalZone | null {
    if (s.gx == null || s.gy == null) return null
    if (s.gx < 0 || s.gx > 1 || s.gy < 0 || s.gy > 1) return 'vorbei'
    const col = s.gx < 1 / 3 ? 'links' : s.gx < 2 / 3 ? 'mitte' : 'rechts'
    const row = s.gy >= 2 / 3 ? 'oben' : s.gy >= 1 / 3 ? 'mitte' : 'unten'
    return `${row}-${col}`
  }

  static inGoal(s: Pick<Shot, 'gx' | 'gy'>) {
    const z = ShotGeometry.goalZone(s)
    return z != null && z !== 'vorbei'
  }

  /** Position auf das Spielfeld begrenzen */
  static clampCourt(p: Point): Point {
    const { HALF_WIDTH, DEPTH } = ShotGeometry
    return { x: ShotGeometry.round(Math.min(HALF_WIDTH, Math.max(-HALF_WIDTH, p.x))), y: ShotGeometry.round(Math.min(DEPTH, Math.max(0, p.y))) }
  }

  /** Torziel begrenzen (etwas Rand für „vorbei") */
  static clampGoal(p: { gx: number; gy: number }) {
    const c = (v: number) => ShotGeometry.round(Math.min(1.5, Math.max(-0.5, v)), 3)
    return { gx: c(p.gx), gy: c(p.gy) }
  }

  private static round(v: number, digits = 2) {
    const f = 10 ** digits
    return Math.round(v * f) / f
  }
}
