// Datentypen rund um handball4all (Spielplan, Tabelle, Spielbericht)

export type Side = 'home' | 'guest'

export interface Venue {
  id: string | null
  name: string
  street: string
  postal: string
  town: string
}

export interface Game {
  id: string // h4a gID
  reportId: string | null // h4a sGID (Spielbericht)
  nr: string
  date: string // YYYY-MM-DD
  time: string // HH:MM
  weekday: string
  home: string // Kurzname wie im Spielplan
  guest: string
  homeGoals: number | null
  guestGoals: number | null
  homeHalftime: number | null
  guestHalftime: number | null
  venue: Venue
  comment: string | null
  /** Token des h4a-Livetickers, solange das Spiel live ist */
  ticker?: string | null
}

export interface TableRow {
  rank: number
  teamId: string
  team: string // langer Name aus der Tabelle
  short: string | null // passender Kurzname aus dem Spielplan
  played: number
  won: number
  draw: number
  lost: number
  goalsFor: number
  goalsAgainst: number
  pointsPlus: number
  pointsMinus: number
}

export interface League {
  id: number // gClassID
  og: number
  short: string
  name: string
  headline: string
  updated: string | null
  teams: string[] // Kurznamen aus dem Spielplan
  table: TableRow[]
  games: Game[]
}

export interface LeagueInfo {
  id: number
  short: string
  name: string
  gender: string | null
  ageGroup: string | null
}

export interface Org {
  id: number
  name: string
}

// ---- Spielbericht ----

export interface RosterPlayer {
  nr: string
  name: string
  /** Tore laut Mannschaftsliste (inkl. 7m) */
  goals: number
  sevenMAttempts: number
  sevenMGoals: number
}

export interface Official {
  role: string // A–E
  name: string
}

export interface TeamSheet {
  name: string
  players: RosterPlayer[]
  officials: Official[]
}

export type EventType = 'goal' | '7m-goal' | '7m-miss' | 'warning' | '2min' | 'disq' | 'timeout' | 'other'

export interface GameEvent {
  /** Spielzeit in Sekunden */
  t: number
  type: EventType
  side: Side | null
  /** Rückennummer oder A–E bei Offiziellen */
  nr: string | null
  name: string | null
  /** Spielstand nach dem Ereignis (nur bei Toren) */
  score: [number, number] | null
  raw: string
}

export interface ParsedReport {
  venue: string | null
  spectators: number | null
  halftime: [number, number] | null
  final: [number, number] | null
  home: TeamSheet
  guest: TeamSheet
  events: GameEvent[]
}

export interface TeamLabels {
  home?: string
  guest?: string
}
