// Typen für die aus dem Festspielen-Repo übernommene Regel-Logik (festspielen.js)
export const STATUS: { FREE: 'frei'; LOCKED: 'fest' }
export const CAT_LABEL: Record<string, string>
export function parseTeam(team: string): { club: string; rank: number }
export function relatedTeam(club: string, team: string): boolean
export function nameKey(name: string): string
export function youthIndex(games: any[]): Map<string, any[]>
export function computeClub(games: any[], club: string, now?: string, youth?: Map<string, any[]>): FestspielenResult

export interface FestspielenPlayer {
  key: string
  name: string
  nr: string
  youth: boolean
  status: 'frei' | 'fest'
  lockedIn: string | null
  blocked: string[]
  hints: { team: string; hint: 'gefaehrdet' | 'bald-frei' }[]
  perTeam: { team: string; rank: number; sequence: boolean[]; played: number; status: 'frei' | 'fest' }[]
  violations: number
  youthTeams: { team: string; cat: string; played: number }[]
}
export interface FestspielenViolation {
  game: { gID: string; date: string; home: string; guest: string }
  team: string
  player: string
  playerKey: string
  nr: string
  reasons: { type: string; text: string }[]
}
export interface FestspielenResult {
  /** missing = vergangene Spiele ohne Spielbericht */
  teams: { name: string; rank: number; missing: number }[]
  players: FestspielenPlayer[]
  violations: FestspielenViolation[]
}
