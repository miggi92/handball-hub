// Datentypen für Benachrichtigungen (Änderungen im Spielplan → Push-Nachricht)
import type { Game } from '../h4a/types'

/** Ereignistypen, die ein Trainer einzeln an- und abschalten kann */
export type NotificationKind = 'results' | 'changes' | 'reminders'

export type ScheduleChange =
  | { type: 'result'; game: Game } // Ergebnis eingetragen
  | { type: 'report'; game: Game } // Spielbericht (PDF) erschienen, Ergebnis war schon bekannt
  | { type: 'moved'; game: Game; before: Game; fields: MovedField[] } // Datum, Zeit oder Halle geändert

export type MovedField = 'date' | 'time' | 'venue'

/** Fertige Push-Nachricht (Inhalt der Web-Push-Payload) */
export interface PushMessage {
  kind: NotificationKind
  title: string
  body: string
  url: string // App-Route, die beim Antippen geöffnet wird
  tag: string // gleiche Tags ersetzen sich auf dem Gerät statt sich zu stapeln
  /** Knöpfe in der Benachrichtigung (Android/Chrome; iOS zeigt sie nicht) – url: App-Route oder https-Adresse */
  actions?: PushAction[]
}

export interface PushAction {
  action: string
  title: string
  url: string
}

/** Mannschaft aus Sicht der Benachrichtigungen */
export interface NotifyTeam {
  id: string
  teamName: string // Kurzname wie im h4a-Spielplan
}
