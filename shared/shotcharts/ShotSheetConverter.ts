// Rechnet das Ergebnis der Foto-Erkennung (Pixel auf dem Bogen) in Würfe (Meter / Torkoordinaten) um.
// Jedes Spielfeld-Diagramm bringt seinen eigenen Maßstab mit: Feldbreite = 20 m, Torlinie = Oberkante des Feldes.
import { ShotGeometry } from './ShotGeometry'
import type { Shot, ShotResult } from './types'

export interface PixelPoint {
  x: number
  y: number
}

export interface PixelBox {
  left: number
  top: number
  right: number
  bottom: number
}

export type ShotMark = 'x' | 'o' | 'other'

/** Ergebnis der Bilderkennung (so liefert es das Modell) */
export interface RecognizedSheet {
  diagrams: {
    nr: string
    /** Spielfeld-Rahmen: linke/rechte Seitenlinie und Torlinie (y) */
    court: { left: number; right: number; goal_line_y: number }
    /** gezeichnetes Tor (Ansicht von vorn) */
    goal: PixelBox
    shots: { from: PixelPoint; to: PixelPoint | null; mark: ShotMark }[]
  }[]
  seven_meters: {
    nr: string
    goal: PixelBox
    shots: { to: PixelPoint | null; mark: ShotMark }[]
  }[]
}

/** Welches Zeichen steht auf dem Bogen für ein Tor? none = ○ und × heißen nur „Wurf“ */
export type GoalMark = 'o' | 'x' | 'none'

export interface ConvertOptions {
  goalMark: GoalMark
  /** IDs für neue Würfe (Tests: deterministisch) */
  id?: () => string
}

export class ShotSheetConverter {
  static convert(sheet: RecognizedSheet, opts: ConvertOptions): Shot[] {
    const id = opts.id ?? (() => crypto.randomUUID())
    const shots: Shot[] = []
    for (const d of sheet.diagrams ?? []) {
      const nr = ShotSheetConverter.nr(d.nr)
      const width = d.court.right - d.court.left
      if (!nr || !(width > 0)) continue
      const scale = width / (2 * ShotGeometry.HALF_WIDTH) // Pixel pro Meter
      const center = (d.court.left + d.court.right) / 2
      for (const s of d.shots ?? []) {
        const pos = ShotGeometry.clampCourt({ x: (s.from.x - center) / scale, y: (s.from.y - d.court.goal_line_y) / scale })
        const target = ShotSheetConverter.target(s.to, d.goal)
        shots.push({ id: id(), nr, ...pos, ...target, sevenM: false, result: ShotSheetConverter.result(s.mark, target, opts.goalMark) })
      }
    }
    for (const d of sheet.seven_meters ?? []) {
      const nr = ShotSheetConverter.nr(d.nr)
      if (!nr) continue
      for (const s of d.shots ?? []) {
        const target = ShotSheetConverter.target(s.to, d.goal)
        shots.push({ id: id(), nr, ...ShotGeometry.SEVEN_M, ...target, sevenM: true, result: ShotSheetConverter.result(s.mark, target, opts.goalMark) })
      }
    }
    return shots
  }

  /** Punkt im gezeichneten Tor -> 0…1 (außerhalb = vorbei) */
  static target(to: PixelPoint | null, goal: PixelBox): { gx: number | null; gy: number | null } {
    const w = goal.right - goal.left
    const h = goal.bottom - goal.top
    if (!to || !(w > 0) || !(h > 0)) return { gx: null, gy: null }
    return ShotGeometry.clampGoal({ gx: (to.x - goal.left) / w, gy: (goal.bottom - to.y) / h })
  }

  static result(mark: ShotMark, target: { gx: number | null; gy: number | null }, goalMark: GoalMark): ShotResult {
    // klar neben das Tor gezielt ist immer vorbei
    const outside = target.gx != null && !ShotGeometry.inGoal(target)
    if (goalMark === 'none') return outside ? 'miss' : 'unknown'
    if (mark === goalMark) return 'goal'
    // kein Tor: aufs Tor = gehalten, sonst vorbei
    return ShotGeometry.inGoal(target) ? 'saved' : 'miss'
  }

  /** Nur Ziffern; leere/unleserliche Nummern werden verworfen */
  private static nr(v: string) {
    const n = String(v ?? '').replace(/\D/g, '').replace(/^0+(?=\d)/, '')
    return n.length && n.length <= 3 ? n : null
  }
}
