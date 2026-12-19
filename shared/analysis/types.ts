import type { Game, Side } from '../h4a/types'
import type { Position } from './positions'

export interface PlayerLine {
  key: string
  nr: string
  name: string
  goals: number
  fieldGoals: number
  sevenMGoals: number
  sevenMAttempts: number
  warnings: number
  twoMin: number
  disq: number
}

export interface Run {
  goals: number
  from: number
  to: number
}

export interface SideStats {
  team: string
  reportName: string
  goals: number
  halftime: number | null
  fieldGoals: number
  sevenMGoals: number
  sevenMAttempts: number
  warnings: number
  twoMin: number
  disq: number
  timeouts: number[]
  /** Tore je 10-Minuten-Abschnitt */
  segments: number[]
  bestRun: Run | null
  maxLead: number
  goalsPowerplay: number // in Überzahl erzielt
  goalsShorthanded: number // in Unterzahl erzielt
  concededPowerplay: number // in Überzahl kassiert
  concededShorthanded: number // in Unterzahl kassiert
  players: PlayerLine[]
  officials: { role: string; name: string }[]
}

export interface TimeoutEffect {
  side: Side
  t: number
  /** Tore [eigene, Gegner] in den 5 Minuten davor / danach */
  before: [number, number]
  after: [number, number]
}

export interface GameAnalysis {
  home: SideStats
  guest: SideStats
  timeline: { t: number; home: number; guest: number }[]
  leadChanges: number
  ties: number
  timeoutEffects: TimeoutEffect[]
  hasEvents: boolean
}

export interface SeasonPlayer extends PlayerLine {
  games: number
  numbers: string[]
  lastSeen: string
}

export interface TeamGameRow {
  game: Game
  side: Side
  opponent: string
  goalsFor: number
  goalsAgainst: number
  result: 'S' | 'U' | 'N'
  analysis?: GameAnalysis | null
}

export interface Record3 {
  won: number
  draw: number
  lost: number
}

export interface TeamSeason extends Record3 {
  team: string
  played: number
  goalsFor: number
  goalsAgainst: number
  halftimeFor: number
  halftimeAgainst: number
  withReport: number
  fieldGoals: number
  sevenMGoals: number
  sevenMAttempts: number
  sevenMGoalsAgainst: number
  sevenMAttemptsAgainst: number
  warnings: number
  twoMin: number
  disq: number
  twoMinAgainst: number
  timeouts: number
  segmentsFor: number[]
  segmentsAgainst: number[]
  goalsPowerplay: number
  goalsShorthanded: number
  concededPowerplay: number
  concededShorthanded: number
  form: TeamGameRow[]
  home: Record3
  away: Record3
  games: TeamGameRow[]
  players: SeasonPlayer[]
}

export interface PlayerMeta {
  position?: Position | null
  secondPosition?: Position | null
  birthYear?: number | null
  u21?: boolean | null
  youth?: boolean | null
  throwingHand?: 'links' | 'rechts' | null
  notes?: string | null
}

export interface PositionStat {
  position: Position | 'unbekannt'
  label: string
  goals: number
  fieldGoals: number
  sevenMGoals: number
  players: number
}

export type Insight = { tone: 'good' | 'bad' | 'neutral'; text: string }
