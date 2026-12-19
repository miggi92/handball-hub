// Vertrag für die Daten eines Trainers (Mannschaften, Spielerinfos, Spielnotizen).
// Zwei Umsetzungen: SupabaseTrainerRepository (mit Account) und LocalTrainerRepository (Demo, im Browser).
import type { NotificationKind, Position } from '#shared'

export interface TeamRecord {
  id: string
  og: number
  leagueId: number
  leagueShort: string
  leagueName: string
  teamName: string // Kurzname wie im h4a-Spielplan
  club: string
  season: string | null
  createdAt: string
}

export type NewTeam = Omit<TeamRecord, 'id' | 'createdAt'>

export interface PlayerRecord {
  id?: string
  club: string
  name: string
  nameKey: string
  position: Position | null
  secondPosition: Position | null
  birthYear: number | null
  u21: boolean
  youth: boolean
  throwingHand: 'links' | 'rechts' | null
  notes: string | null
}

export interface GameNoteRecord {
  teamId: string
  gameId: string
  rating: number | null
  notes: string | null
}

/** Web-Push-Abo eines Geräts inkl. Einstellungen je Ereignistyp */
export interface PushSubscriptionRecord {
  endpoint: string
  p256dh: string
  auth: string
  device: string | null
  prefs: Record<NotificationKind, boolean>
}

export interface TrainerRepository {
  readonly kind: 'supabase' | 'local'
  listTeams(): Promise<TeamRecord[]>
  getTeam(id: string): Promise<TeamRecord | null>
  addTeam(team: NewTeam): Promise<TeamRecord>
  removeTeam(id: string): Promise<void>
  /** Spielerinfos eines oder mehrerer Vereine */
  listPlayers(clubs: string[]): Promise<PlayerRecord[]>
  savePlayer(player: PlayerRecord): Promise<PlayerRecord>
  getGameNote(teamId: string, gameId: string): Promise<GameNoteRecord | null>
  saveGameNote(note: GameNoteRecord): Promise<void>
  /** Push-Abos (nur mit Account; im Demo-Modus gibt es keine Benachrichtigungen) */
  getPushSubscription(endpoint: string): Promise<PushSubscriptionRecord | null>
  savePushSubscription(sub: PushSubscriptionRecord): Promise<void>
  removePushSubscription(endpoint: string): Promise<void>
}

export function emptyPlayer(club: string, name: string, nameKey: string): PlayerRecord {
  return { club, name, nameKey, position: null, secondPosition: null, birthYear: null, u21: false, youth: false, throwingHand: null, notes: null }
}
