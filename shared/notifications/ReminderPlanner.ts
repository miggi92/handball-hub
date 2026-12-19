// Bestimmt, für welche Spiele jetzt die Erinnerung am Vortag fällig ist.
import type { Game } from '../h4a/types'
import { ScheduleDiff } from './ScheduleDiff'

export interface ReminderOptions {
  /** Ab dieser Uhrzeit (Ortszeit) wird am Vortag erinnert */
  fromHour?: number
  timeZone?: string
}

export class ReminderPlanner {
  static readonly DEFAULT_HOUR = 17
  static readonly TIME_ZONE = 'Europe/Berlin'

  /** Spiele von morgen, die noch nicht erinnert wurden – aber erst ab `fromHour` Uhr Ortszeit */
  static due(games: Game[], now: Date, reminded: Iterable<string>, opts: ReminderOptions = {}): Game[] {
    const { date, hour } = ReminderPlanner.local(now, opts.timeZone ?? ReminderPlanner.TIME_ZONE)
    if (hour < (opts.fromHour ?? ReminderPlanner.DEFAULT_HOUR)) return []
    const tomorrow = ReminderPlanner.addDays(date, 1)
    const done = new Set(reminded)
    return games.filter((g) => g.date === tomorrow && !done.has(g.id) && !ScheduleDiff.hasResult(g))
  }

  /** Datum (YYYY-MM-DD) und Stunde in der angegebenen Zeitzone */
  static local(now: Date, timeZone: string) {
    const parts = Object.fromEntries(
      new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', hourCycle: 'h23' })
        .formatToParts(now)
        .map((p) => [p.type, p.value]),
    )
    return { date: `${parts.year}-${parts.month}-${parts.day}`, hour: Number(parts.hour) }
  }

  static addDays(isoDay: string, days: number) {
    const d = new Date(`${isoDay}T12:00:00Z`)
    d.setUTCDate(d.getUTCDate() + days)
    return d.toISOString().slice(0, 10)
  }

  /** Erinnerungen nur für Spiele behalten, die noch kommen (Liste klein halten) */
  static prune(reminded: Iterable<string>, games: Game[], now: Date) {
    const today = ReminderPlanner.local(now, ReminderPlanner.TIME_ZONE).date
    const upcoming = new Set(games.filter((g) => g.date >= today).map((g) => g.id))
    return [...reminded].filter((id) => upcoming.has(id))
  }
}
