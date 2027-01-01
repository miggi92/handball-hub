// Vertrag für die Daten eines Trainers (Mannschaften, Spielerinfos, Spielnotizen).
// Zwei Umsetzungen: SupabaseTrainerRepository (mit Account) und LocalTrainerRepository (Demo, im Browser).
import type { AiSummary, AiSummaryKind, Defense, MemberRole, NotificationKind, PlayStep, Position, Shot, ShotChartInfo, TeamRole } from '#shared'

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
  /** Rolle des angemeldeten Nutzers (geteilte Mannschaften) */
  role: TeamRole
  /** Account, dem die Mannschaft gehört (dort liegen auch die Spielerinfos) */
  ownerId: string
}

export type NewTeam = Omit<TeamRecord, 'id' | 'createdAt' | 'role' | 'ownerId'>

/** Mitglied einer geteilten Mannschaft */
export interface MemberRecord {
  userId: string
  role: MemberRole
  name: string | null
  email: string | null
  createdAt: string
}

/** Einladungslink */
export interface InviteRecord {
  id: string
  token: string
  role: MemberRole
  expiresAt: string
}

/** Vorschau einer Einladung (vor dem Annehmen) */
export interface InviteInfo {
  teamName: string
  leagueName: string
  role: MemberRole
  expired: boolean
}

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
  /** wer das Wurfbild angelegt hat */
  ownerId: string | null
}

/** id optional: offline angelegte Wurfbilder bringen ihre ID mit */
export type NewShotChart = Omit<ShotChartRecord, 'id' | 'path' | 'createdAt' | 'ownerId'> & { id?: string }

/** Spielzug einer Mannschaft (Taktiktafel) */
export interface PlayRecord {
  id: string
  teamId: string
  /** eigener Name; null = automatisch (PlayNarrator) */
  name: string | null
  defense: Defense
  steps: PlayStep[]
  /** eigene Version der anderen Seite; null oder leer = gespiegelt aus steps */
  otherSteps?: PlayStep[] | null
  createdAt: string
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
  /** angemeldeter Nutzer (Demo: 'local') */
  currentUserId(): Promise<string | null>
  /** Spielerinfos eines oder mehrerer Vereine; owner = Account der Mannschaft (geteilte Mannschaften) */
  listPlayers(clubs: string[], owner?: string | null): Promise<PlayerRecord[]>
  savePlayer(player: PlayerRecord, owner?: string | null): Promise<PlayerRecord>
  getGameNote(teamId: string, gameId: string): Promise<GameNoteRecord | null>
  saveGameNote(note: GameNoteRecord): Promise<void>
  /** KI-Zusammenfassung: subject = h4a gID (Spiel) bzw. Kurzname (Gegner) */
  getAiSummary(teamId: string, kind: AiSummaryKind, subject: string): Promise<AiSummary | null>
  saveAiSummary(teamId: string, subject: string, summary: AiSummary): Promise<void>
  /** Wurfbilder einer eigenen Mannschaft gegen einen Gegner */
  listShotCharts(teamId: string, opponent: string): Promise<ShotChartRecord[]>
  /** Wurfbild anlegen, optional mit Foto (bereits verkleinert, JPEG) */
  addShotChart(chart: NewShotChart, image: Blob | null): Promise<ShotChartRecord>
  /** Spiel, Datum, Notiz und Würfe ändern (das Foto bleibt) */
  updateShotChart(chart: ShotChartRecord): Promise<ShotChartRecord>
  removeShotChart(chart: ShotChartRecord): Promise<void>
  /** Anzeige-URLs je Wurfbild-ID (bei Supabase signiert, 1 Stunde gültig) */
  shotChartUrls(charts: ShotChartRecord[]): Promise<Map<string, string>>
  /** Spielzüge einer Mannschaft, älteste zuerst; die ID vergibt die App (auch offline) */
  listPlays(teamId: string): Promise<PlayRecord[]>
  addPlay(play: PlayRecord): Promise<void>
  updatePlay(play: PlayRecord): Promise<void>
  removePlay(play: PlayRecord): Promise<void>
  /** Teilen (nur mit Account) */
  listMembers(teamId: string): Promise<MemberRecord[]>
  updateMemberRole(teamId: string, userId: string, role: MemberRole): Promise<void>
  /** Mitglied entfernen bzw. selbst austreten */
  removeMember(teamId: string, userId: string): Promise<void>
  listInvites(teamId: string): Promise<InviteRecord[]>
  createInvite(teamId: string, role: MemberRole): Promise<InviteRecord>
  removeInvite(id: string): Promise<void>
  inviteInfo(token: string): Promise<InviteInfo | null>
  /** Einladung annehmen; liefert die Mannschafts-ID */
  acceptInvite(token: string, name: string): Promise<string>
  /** Push-Abos (nur mit Account; im Demo-Modus gibt es keine Benachrichtigungen) */
  getPushSubscription(endpoint: string): Promise<PushSubscriptionRecord | null>
  savePushSubscription(sub: PushSubscriptionRecord): Promise<void>
  removePushSubscription(endpoint: string): Promise<void>
}

export function emptyPlayer(club: string, name: string, nameKey: string): PlayerRecord {
  return { club, name, nameKey, position: null, secondPosition: null, birthYear: null, u21: false, youth: false, throwingHand: null, notes: null }
}
