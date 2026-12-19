// Vergleicht zwei Stände eines Liga-Spielplans und liefert die für Trainer relevanten Änderungen.
import type { Game } from '../h4a/types'
import type { MovedField, ScheduleChange } from './types'

export class ScheduleDiff {
  /**
   * @param before letzter gespeicherter Stand (Snapshot)
   * @param after aktueller Stand von handball4all
   */
  static diff(before: Game[], after: Game[]): ScheduleChange[] {
    const old = new Map(before.map((g) => [g.id, g]))
    const changes: ScheduleChange[] = []
    for (const game of after) {
      const prev = old.get(game.id)
      if (!prev) continue // neu angesetzte Spiele (z. B. Nachholspiele) melden wir nicht
      if (!ScheduleDiff.hasResult(prev) && ScheduleDiff.hasResult(game)) {
        changes.push({ type: 'result', game })
        continue
      }
      if (!prev.reportId && game.reportId) {
        changes.push({ type: 'report', game })
        continue
      }
      if (ScheduleDiff.hasResult(game)) continue // gespielte Spiele werden nicht mehr „verlegt“
      const fields = ScheduleDiff.movedFields(prev, game)
      if (fields.length) changes.push({ type: 'moved', game, before: prev, fields })
    }
    return changes
  }

  static hasResult(g: Game) {
    return g.homeGoals != null && g.guestGoals != null
  }

  static movedFields(a: Game, b: Game): MovedField[] {
    const fields: MovedField[] = []
    if (a.date && b.date && a.date !== b.date) fields.push('date')
    if (a.time && b.time && a.time !== b.time) fields.push('time')
    const venue = (g: Game) => g.venue.id || `${g.venue.name}|${g.venue.town}`
    if (venue(a) !== venue(b) && (b.venue.id || b.venue.name)) fields.push('venue')
    return fields
  }
}
