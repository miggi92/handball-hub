// Wurfbilder eines Gegners: Sortierung und Beschriftung (welches Spiel, welches Datum).
import type { Game } from '../h4a/types'

/** Gemeinsame Felder eines gespeicherten Wurfbilds (Repository-unabhängig) */
export interface ShotChartInfo {
  id: string
  gameId: string | null
  takenOn: string | null // YYYY-MM-DD
  notes: string | null
  createdAt: string // ISO
}

export interface ShotChartEntry<T extends ShotChartInfo> {
  chart: T
  game: Game | null
  date: string // YYYY-MM-DD fürs Sortieren und Anzeigen
  title: string // z. B. "SG Heuchelb. – SU Neckarsulm 3 (26:19)"
}

export class ShotChartCatalog {
  /** Neueste zuerst; Spiel-Datum vor Aufnahme-Datum vor Upload-Datum */
  static entries<T extends ShotChartInfo>(charts: T[], games: Game[]): ShotChartEntry<T>[] {
    const byId = new Map(games.map((g) => [g.id, g]))
    return charts
      .map((chart) => {
        const game = chart.gameId ? byId.get(chart.gameId) ?? null : null
        const date = game?.date ?? chart.takenOn ?? chart.createdAt.slice(0, 10)
        return { chart, game, date, title: ShotChartCatalog.title(game) }
      })
      .sort((a, b) => b.date.localeCompare(a.date) || b.chart.createdAt.localeCompare(a.chart.createdAt))
  }

  static title(game: Game | null) {
    if (!game) return 'Wurfbild'
    const score = game.homeGoals != null && game.guestGoals != null ? ` (${game.homeGoals}:${game.guestGoals})` : ''
    return `${game.home} – ${game.guest}${score}`
  }

  /** Spiele, zu denen ein Wurfbild des Gegners passt: seine Spiele, neueste zuerst (gespielte vor offenen) */
  static gameOptions(games: Game[], opponent: string, today: string): Game[] {
    return games
      .filter((g) => (g.home === opponent || g.guest === opponent) && g.date <= today)
      .sort((a, b) => b.date.localeCompare(a.date))
  }
}
