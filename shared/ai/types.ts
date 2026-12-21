// KI-Zusammenfassungen (Spiel-Zusammenfassung und Gegner-Scouting)

export type AiSummaryKind = 'game' | 'opponent'

export interface AiSummarySection {
  title: string
  items: string[]
}

export interface AiSummary {
  kind: AiSummaryKind
  headline: string
  /** Fließtext, wenige Sätze */
  text: string
  sections: AiSummarySection[]
  createdAt: string // ISO
}
