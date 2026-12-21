// Formuliert aus Spielplan-Änderungen die Push-Nachrichten für eine Mannschaft.
import { isPlayed } from '../h4a/schedule/LeagueMapper'
import type { Game, TableRow } from '../h4a/types'
import { H4A } from '../h4a/util'
import type { MovedField, NotifyTeam, PushMessage, ScheduleChange } from './types'

const FIELD_LABELS: Record<MovedField, string> = { date: 'Datum', time: 'Anpfiff', venue: 'Halle' }

export class NotificationComposer {
  /** Nachrichten zu Änderungen an Spielen dieser Mannschaft */
  static changes(team: NotifyTeam, changes: ScheduleChange[]): PushMessage[] {
    return changes.filter((c) => NotificationComposer.involves(team, c.game)).map((c) => NotificationComposer.change(team, c))
  }

  /**
   * Erinnerungen am Vorabend für die Spiele dieser Mannschaft von morgen: Halle + Kurzinfo zum Gegner,
   * Antippen öffnet die Gegneranalyse, Knöpfe „Gegner-PDF“ und „Route“.
   * league: Tabelle und Spielplan der Liga für die Kurzinfo (optional)
   */
  static reminders(team: NotifyTeam, games: Game[], league?: { table: TableRow[]; games: Game[] }): PushMessage[] {
    return games
      .filter((g) => NotificationComposer.involves(team, g))
      .map((g) => {
        const opp = g.home === team.teamName ? g.guest : g.home
        const analysis = `/teams/${team.id}/gegner/${encodeURIComponent(opp)}`
        const venue = [g.venue.name, g.venue.town].filter(Boolean).join(', ') || 'Halle noch offen'
        const info = league ? NotificationComposer.opponentInfo(opp, league.table, league.games) : ''
        const actions = [{ action: 'pdf', title: 'Gegner-PDF', url: `${analysis}?pdf=1` }]
        if (g.venue.name || g.venue.town) actions.push({ action: 'route', title: 'Route', url: H4A.mapsUrl(g.venue) })
        return {
          kind: 'reminders' as const,
          title: `Morgen ${g.time} Uhr: ${NotificationComposer.opponentLine(team, g)}`,
          body: info ? `${venue}\nGegner: ${info}` : venue,
          url: analysis,
          tag: `reminder-${team.id}-${g.id}`,
          actions,
        }
      })
  }

  /** "3. Platz · 14:4 Punkte · Form S S N U S" (Form: letzte 5 Spiele, neuestes rechts) */
  static opponentInfo(opp: string, table: TableRow[], games: Game[]) {
    const row = table.find((r) => r.short === opp)
    const form = games
      .filter((g) => isPlayed(g) && (g.home === opp || g.guest === opp))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
      .slice(-5)
      .map((g) => {
        const diff = (g.homeGoals! - g.guestGoals!) * (g.home === opp ? 1 : -1)
        return diff > 0 ? 'S' : diff < 0 ? 'N' : 'U'
      })
    return [row ? `${row.rank}. Platz` : '', row ? `${row.pointsPlus}:${row.pointsMinus} Punkte` : '', form.length ? `Form ${form.join(' ')}` : '']
      .filter(Boolean)
      .join(' · ')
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
