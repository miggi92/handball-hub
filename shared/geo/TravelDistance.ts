// Ungefähre Fahrstrecke zwischen zwei Postleitzahlen: Luftlinie zwischen den PLZ-Mittelpunkten × Umwegfaktor.
// Bewusst ohne Routendienst: offline nutzbar, keine Daten an Dritte. Tabelle: shared/geo/plz.json (nur Deutschland).

/** PLZ -> [Breite, Länge] */
export type PostalCoords = Record<string, number[]>

export class TravelDistance {
  /** Straßen sind im Schnitt rund 30 % länger als die Luftlinie */
  static readonly DETOUR = 1.3
  private static readonly EARTH_KM = 6371

  constructor(private readonly coords: PostalCoords) {}

  /** Einfache Strecke in km (ungerundet); null, wenn eine PLZ unbekannt ist */
  between(from: string, to: string): number | null {
    const a = this.coords[from.trim()]
    const b = this.coords[to.trim()]
    if (!a || !b) return null
    return TravelDistance.airline(a, b) * TravelDistance.DETOUR
  }

  /** Luftlinie in km (Haversine) */
  static airline(a: number[], b: number[]) {
    const rad = (deg: number) => (deg * Math.PI) / 180
    const [lat1 = 0, lng1 = 0] = a
    const [lat2 = 0, lng2 = 0] = b
    const h = Math.sin(rad(lat2 - lat1) / 2) ** 2 + Math.cos(rad(lat1)) * Math.cos(rad(lat2)) * Math.sin(rad(lng2 - lng1) / 2) ** 2
    return 2 * TravelDistance.EARTH_KM * Math.asin(Math.sqrt(h))
  }
}
