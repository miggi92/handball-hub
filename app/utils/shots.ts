// Farben und Beschriftungen für Würfe (App-Darstellung; PDF nutzt dieselben Werte)
import type { ShotResult } from '#shared'

export const SHOT_COLORS: Record<ShotResult, string> = {
  goal: '#16a34a',
  saved: '#d97706',
  miss: '#94a3b8',
  blocked: '#dc2626',
  unknown: '#6366f1',
}

/** Zeichenfläche: Tor (Vorderansicht) über der Torlinie, darunter das Feld – wie auf dem Papierbogen */
export const COURT_SVG = {
  viewBox: { x: -10.3, y: -6.8, w: 20.6, h: 20.1 },
  goal: { left: -3, right: 3, top: -4.5, bottom: -0.5 }, // 3 m × 2 m im Maßstab 2:1
  toGoal(gx: number, gy: number) {
    const g = COURT_SVG.goal
    return { x: g.left + gx * (g.right - g.left), y: g.bottom - gy * (g.bottom - g.top) }
  },
  fromGoal(x: number, y: number) {
    const g = COURT_SVG.goal
    return { gx: (x - g.left) / (g.right - g.left), gy: (g.bottom - y) / (g.bottom - g.top) }
  },
}
