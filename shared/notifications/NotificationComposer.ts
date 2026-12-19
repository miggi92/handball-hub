// Formuliert aus Spielplan-Änderungen die Push-Nachrichten für eine Mannschaft.
import type { Game } from '../h4a/types'
import type { MovedField, NotifyTeam, PushMessage, ScheduleChange } from './types'

const FIELD_LABELS: Record<MovedField, string> = { date: 'Datum', time: 'Anpfiff', venue: 'Halle' }

export class NotificationComposer {
  /** Nachrichten zu Änderungen an Spielen dieser Mannschaft */
  static changes(team: NotifyTeam, changes: ScheduleChange[]): PushMessage[] {
    return changes.filter((c) => NotificationComposer.involves(team, c.game)).map((c) => NotificationComposer.change(team, c))
  }

  /** Erinnerungen für die Spiele dieser Mannschaft von morgen */
  static reminders(team: NotifyTeam, games: Game[]): PushMessage[] {
    return games
      .filter((g) => NotificationComposer.involves(team, g))
      .map((g) => ({
        kind: 'reminders' as const,
        title: `Morgen ${g.time} Uhr: ${NotificationComposer.opponentLine(team, g)}`,
        body: [g.venue.name, g.venue.town].filter(Boolean).join(', ') || 'Halle noch offen',
        url: `/teams/${team.id}/spiel/${g.id}`,
        tag: `reminder-${team.id}-${g.id}`,
      }))
  }

  static involves(team: NotifyTeam, g: Game) {
    return g.home === team.teamName || g.guest === team.teamName
  }

  private static change(team: NotifyTeam, c: ScheduleChange): PushMessage {
    const g = c.game
    const url = `/teams/${team.id}/spiel/${g.id}`
    const tag = `game-${team.id}-${g.id}`
    if (c.type === 'moved') {
      const what = c.fields.map((f) => FIELD_LABELS[f]).join(', ')
      return {
        kind: 'changes',
        title: `Spiel verlegt: ${NotificationComposer.opponentLine(team, g)}`,
        body: `${what} geändert – jetzt ${NotificationComposer.when(g)}${g.venue.name ? `, ${g.venue.name}` : ''}`,
        url,
        tag,
      }
    }
    const score = `${g.home} – ${g.guest} ${g.homeGoals}:${g.guestGoals}`
    if (c.type === 'report') {
      return { kind: 'results', title: 'Spielbericht da', body: `${score} – Auswertung ansehen`, url, tag }
    }
    const own = g.home === team.teamName ? 'home' : 'guest'
    const diff = (g.homeGoals! - g.guestGoals!) * (own === 'home' ? 1 : -1)
    const title = diff > 0 ? 'Sieg' : diff < 0 ? 'Niederlage' : 'Unentschieden'
    return {
      kind: 'results',
      title: `${title}: ${score}`,
      body: g.reportId ? 'Spielbericht ist da – Auswertung ansehen' : 'Ergebnis eingetragen, Spielbericht folgt',
      url,
      tag,
    }
  }

  /** "gegen TSV X" / "bei TSV X" aus Sicht der Mannschaft */
  static opponentLine(team: NotifyTeam, g: Game) {
    return g.home === team.teamName ? `gegen ${g.guest}` : `bei ${g.home}`
  }

  static when(g: Game) {
    const [y, m, d] = g.date.split('-')
    return `${g.weekday ? g.weekday + ' ' : ''}${d}.${m}.${y?.slice(2)} ${g.time} Uhr`
  }
}
