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

export interface Drought {
  seconds: number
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
  /** längste Zeit ohne eigenes Tor (ab Anpfiff bzw. bis Abpfiff), nur mit Spielverlauf */
  longestDrought: Drought | null
  /** Zeitstrafen (2 Min + Disq.) je 10-Minuten-Abschnitt */
  penaltySegments: number[]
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
  /** Wer hat das erste Tor geworfen? */
  firstGoal: Side | null
  timeoutEffects: TimeoutEffect[]
  hasEvents: boolean
}

export interface SeasonPlayer extends PlayerLine {
  games: number
  numbers: string[]
  lastSeen: string
  /** Tore in den letzten 5 Spielen der Mannschaft mit Bericht (älteste zuerst; null = nicht dabei) */
  recent?: (number | null)[]
}

export interface GoalsSplit {
  played: number
  goalsFor: number
  goalsAgainst: number
}

/** Zusätzliche Saison-Kennzahlen (optional: ältere zwischengespeicherte Auswertungen haben sie nicht) */
export interface SeasonExtras {
  /** Spiele mit höchstens 2 Toren Unterschied */
  close: Record3
  /** Spiele mit mindestens 6 Toren Unterschied */
  clear: Record3
  /** Endergebnis nach Halbzeitstand */
  atHalftime: { leading: Record3; level: Record3; trailing: Record3 }
  /** Endergebnis, wenn wir das erste Tor geworfen bzw. kassiert haben (nur Spiele mit Verlauf) */
  scoredFirst: Record3
  concededFirst: Record3
  home: GoalsSplit
  away: GoalsSplit
  /** Ø längste Torflaute pro Spiel in Sekunden (Spiele mit Verlauf) */
  droughtAvg: number | null
  droughtMax: (Drought & { opponent: string; date: string }) | null
  /** Spiele mit einem Lauf von mindestens 4 Toren am Stück (für / gegen uns) */
  runsFor: number
  runsAgainst: number
  /** meiste eigene Tore am Stück in einem Spiel */
  bestRun?: (Run & { opponent: string; date: string }) | null
  /** Zuschauer laut Spielberichten (nur Spiele mit Angabe) */
  spectators?: { total: number; games: number }
  /** Zeitstrafen je 10-Minuten-Abschnitt (eigene / Gegner) */
  penaltySegments: number[]
  penaltySegmentsAgainst: number[]
  /** Ø verschiedene Torschütz:innen pro Spiel */
  scorersAvg: number | null
  /** Spiele mit Spielverlauf (Basis für Flaute, erstes Tor, Läufe) */
  withEvents: number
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
  more?: SeasonExtras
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
