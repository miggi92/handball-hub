// Würfe im Spielverlauf (Live-Erfassung, Spielzeit in Sekunden): je Abschnitt Würfe, Tore, Quote.
import type { Shot } from './types'

export interface TimelineSegment {
  label: string
  shots: number
  goals: number
  quote: number | null
}

export class ShotTimeline {
  /** Abschnitte à size Sekunden über total Sekunden (Standard: 6 × 10 Minuten); spätere Würfe zählen zum letzten */
  static segments(shots: Shot[], size = 600, total = 3600): TimelineSegment[] {
    const n = Math.ceil(total / size)
    const out = Array.from({ length: n }, (_, i) => ({
      label: `${(i * size) / 60}–${((i + 1) * size) / 60}`,
      list: [] as Shot[],
    }))
    for (const s of shots) {
      if (s.t == null) continue
      out[Math.min(n - 1, Math.floor(s.t / size))]!.list.push(s)
    }
    return out.map(({ label, list }) => {
      const goals = list.filter((s) => s.result === 'goal').length
      const known = list.filter((s) => s.result !== 'unknown').length
      return { label, shots: list.length, goals, quote: known ? Math.round((goals / known) * 100) : null }
    })
  }

  /** haben die Würfe überhaupt Spielzeiten? */
  static timed(shots: Shot[]) {
    return shots.some((s) => s.t != null)
  }
}
