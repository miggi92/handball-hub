// Vertrag für die Daten eines Trainers (Mannschaften, Spielerinfos, Spielnotizen).
// Zwei Umsetzungen: SupabaseTrainerRepository (mit Account) und LocalTrainerRepository (Demo, im Browser).
import type { NotificationKind, Position, Shot, ShotChartInfo } from '#shared'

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

/** Wurfbild zu einem Gegner: Foto des Bogens und/oder digital eingetragene Würfe */
export interface ShotChartRecord extends ShotChartInfo {
  teamId: string // eigene Mannschaft
  opponent: string // Kurzname des Gegners
  path: string | null // Storage-Pfad (Supabase) bzw. Data-URL (Demo); null = ohne Foto
  width: number | null
  height: number | null
  shots: Shot[]
}

export type NewShotChart = Omit<ShotChartRecord, 'id' | 'path' | 'createdAt'>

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
  /** Wurfbilder einer eigenen Mannschaft gegen einen Gegner */
  listShotCharts(teamId: string, opponent: string): Promise<ShotChartRecord[]>
  /** Wurfbild anlegen, optional mit Foto (bereits verkleinert, JPEG) */
  addShotChart(chart: NewShotChart, image: Blob | null): Promise<ShotChartRecord>
  /** Spiel, Datum, Notiz und Würfe ändern (das Foto bleibt) */
  updateShotChart(chart: ShotChartRecord): Promise<ShotChartRecord>
  removeShotChart(chart: ShotChartRecord): Promise<void>
  /** Anzeige-URLs je Wurfbild-ID (bei Supabase signiert, 1 Stunde gültig) */
  shotChartUrls(charts: ShotChartRecord[]): Promise<Map<string, string>>
  /** Push-Abos (nur mit Account; im Demo-Modus gibt es keine Benachrichtigungen) */
  getPushSubscription(endpoint: string): Promise<PushSubscriptionRecord | null>
  savePushSubscription(sub: PushSubscriptionRecord): Promise<void>
  removePushSubscription(endpoint: string): Promise<void>
}

export function emptyPlayer(club: string, name: string, nameKey: string): PlayerRecord {
  return { club, name, nameKey, position: null, secondPosition: null, birthYear: null, u21: false, youth: false, throwingHand: null, notes: null }
}
