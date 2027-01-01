// Spielzüge: Abfolge von Schritten auf einer Spielfeldhälfte.
// Koordinaten wie bei den Wurfbildern (ShotGeometry): x −10 … +10 (links = Linksaußen), y = Abstand zur Torlinie.
import type { Position } from '../analysis/positions'

export type CourtPoint = [x: number, y: number]
export type Attacker = Exclude<Position, 'TW'>
/** 'LA' … 'KM' = Angriff, 'D1' … 'D6' = Abwehr, 'TW' = gegnerischer Torwart */
export type PieceId = string
/** Ball bei einem Angreifer, im Tor oder frei auf dem Feld */
export type BallSpot = Attacker | 'tor' | CourtPoint
export type Defense = '6:0' | '5:1' | '3:2:1' | 'ohne'

export interface PlayStep {
  /** Positionen am Ende des Schritts */
  p: Record<PieceId, CourtPoint>
  b: BallSpot
  /** Bögen: Abstand der Wegmitte von der geraden Linie (PlayPath); fehlt = gerade */
  c?: Record<PieceId, CourtPoint>
  /** eigene Ansage; leer = automatisch (PlayNarrator) */
  n: string
}

/** Was im Schritt passiert, aus den Bewegungen abgelesen (PlayReader) */
export type PlayEvent =
  | { type: 'cross'; from: Attacker; to: Attacker }
  /** Kreuzung ohne Ball: `to` läuft hinter `from` herum */
  | { type: 'switch'; from: Attacker; to: Attacker }
  | { type: 'pass'; to: Attacker }
  | { type: 'shot'; by: Attacker | null; zone: 'aussen' | 'kreis' | 'rueckraum' }
  | { type: 'push' | 'break' | 'high' | 'circle' | 'screen' | 'release' | 'approach' | 'windup' | 'drop' | 'left' | 'right'; who: Attacker; ball: boolean }

/** Vorschlag zum Antippen: Zielposition und/oder neuer Ballort */
export interface PlayAction {
  key: string
  label: string
  pos?: CourtPoint
  ball?: BallSpot
  /** Laufweg als Bogen (siehe PlayStep.c) */
  bend?: CourtPoint
  /** Mitspieler, die dabei gleichzeitig laufen */
  also?: Record<PieceId, CourtPoint>
}
