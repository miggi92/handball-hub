// Gefahrene Kilometer zu den Auswärtsspielen (hin und zurück, ein Fahrzeug, ungefähr)
import type { TravelDistance } from '../geo/TravelDistance'
import type { Game, Venue } from '../h4a/types'
import type { TeamGameRow } from './types'

export interface Trip {
  gameId: string
  date: string
  opponent: string
  town: string
  /** Hin- und Rückweg in km; null = PLZ der Halle unbekannt */
  km: number | null
}

export interface TravelSummary {
  trips: Trip[]
  /** Summe der bekannten Strecken; null, wenn keine berechnet werden konnte */
  total: number | null
  /** Fahrten ohne berechenbare Strecke */
  unknown: number
}

export class SeasonTravel {
  /** Orte der Heimhallen als mögliche Startpunkte, häufigste zuerst (eine je PLZ) */
  static startPoints(team: string, games: Game[]): Venue[] {
    const byPostal = new Map<string, { venue: Venue; n: number }>()
    for (const g of games) {
      if (g.home !== team || !g.venue.postal) continue
      const entry = byPostal.get(g.venue.postal) ?? { venue: g.venue, n: 0 }
      entry.n++
      byPostal.set(g.venue.postal, entry)
    }
    return [...byPostal.values()].sort((a, b) => b.n - a.n).map((e) => e.venue)
  }

  /** Alle gespielten Auswärtsspiele; Heimspiele zählen nicht, auch wenn sie in einer anderen Halle waren */
  static summary(rows: TeamGameRow[], from: string, distance: TravelDistance): TravelSummary {
    const trips = rows
      .filter((r) => r.side === 'guest')
      .map((r): Trip => {
        const oneWay = distance.between(from, r.game.venue.postal)
        return { gameId: r.game.id, date: r.game.date, opponent: r.opponent, town: r.game.venue.town, km: oneWay == null ? null : Math.round(oneWay * 2) }
      })
    const known = trips.filter((t) => t.km != null)
    return {
      trips,
      total: known.length || !trips.length ? known.reduce((a, t) => a + t.km!, 0) : null,
      unknown: trips.length - known.length,
    }
  }
}
