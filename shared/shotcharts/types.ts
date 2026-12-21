// Digitale Würfe (selbst eingetragen oder aus einem Foto erkannt).
// Koordinaten wie auf dem Wurfbild-Bogen: Tor oben, Blick in Angriffsrichtung.

/** unknown = Bogen unterscheidet nicht zwischen Tor und Fehlwurf, Ergebnis noch offen */
export type ShotResult = 'goal' | 'saved' | 'miss' | 'blocked' | 'unknown'

export interface Shot {
  id: string
  nr: string // Rückennummer
  /** Wurfposition in Metern: x = −10 (links) … +10 (rechts), 0 = Tormitte; y = Abstand zur Torlinie */
  x: number
  y: number
  /** Ziel im Tor (Ansicht von vorn): gx 0 = linker Pfosten … 1 = rechter Pfosten, gy 0 = Boden … 1 = Latte; außerhalb = vorbei */
  gx: number | null
  gy: number | null
  result: ShotResult
  sevenM: boolean
  /** wessen Wurf: Gegner (Standard, auch bei älteren Daten) oder eigene Mannschaft (Live-Erfassung) */
  side?: ShotSide
  /** Spielzeit in Sekunden (Live-Erfassung) */
  t?: number | null
  /** Rückennummer der Torhüter:in, auf deren Tor geworfen wurde (Live-Erfassung) */
  gk?: string | null
}

export type ShotSide = 'own' | 'opp'

export const SHOT_RESULTS: Record<ShotResult, string> = {
  goal: 'Tor',
  saved: 'Gehalten',
  miss: 'Vorbei',
  blocked: 'Geblockt',
  unknown: 'Offen',
}

export type ShotZone = 'LA' | 'RL' | 'RM' | 'RR' | 'RA' | 'KM' | '7m'

export const SHOT_ZONES: Record<ShotZone, string> = {
  LA: 'Linksaußen',
  RL: 'Rückraum links',
  RM: 'Rückraum Mitte',
  RR: 'Rückraum rechts',
  RA: 'Rechtsaußen',
  KM: 'Kreis / Durchbruch',
  '7m': '7m',
}

/** Torbereich in 3×3 Feldern, z. B. "oben-links"; "vorbei" außerhalb */
export type GoalZone = `${'oben' | 'mitte' | 'unten'}-${'links' | 'mitte' | 'rechts'}` | 'vorbei'
