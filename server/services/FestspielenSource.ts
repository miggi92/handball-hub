import { readFile } from 'node:fs/promises'
import { ClubFestspielen, LeagueClass, type FestspielenCategory, type FestspielenGame, type Gender, type League, type LeagueInfo, type ParsedReport, type TeamLabels } from '#shared'

export interface FestspielenIndex {
  updatedAt: string
  /** Bezirke mit ihren Vereinen (nur Vereine mit Frauen-Mannschaft) */
  districts: { id: number; name: string; clubs: string[] }[]
  /** alle Vereine (auch nur Männer/Jugend) → Bezirks-IDs */
  clubDistricts: Record<string, number[]>
}

export interface FestspielenData {
  updatedAt: string
  games: FestspielenGame[]
  /** nur Männer: Ligen, in denen der Verein spielt, und wann zuletzt alle Ligen durchsucht wurden */
  leagues?: { ids: { id: number; cat: FestspielenCategory }[]; scannedAt: string }
}

/** Zugriff auf handball4all (in der App gecacht, in Tests eine Attrappe) */
export interface FestspielenH4a {
  leagues(og: number, district?: number): Promise<LeagueInfo[]>
  league(og: number, id: number): Promise<League>
  reports(items: { sGID: string; labels: TeamLabels }[]): Promise<Map<string, ParsedReport>>
}

/**
 * Spiele für den Festspiel-Status eines Vereins.
 * Frauen: fertige Daten des Festspielen-Projekts. Männer: gibt es dort nicht → direkt aus handball4all,
 * in denselben Bezirken und Klassen (M, mA, mB).
 */
export class FestspielenSource {
  /** So lange genügen die bekannten Ligen des Vereins; danach wieder alle durchsuchen (neue Liga, Pokal …) */
  static readonly SCAN_MS = 24 * 3600_000

  private readonly base: string

  constructor(source: string) {
    // frühere Einstellung zeigte auf …/data.json; diese Datei gibt es nicht mehr
    this.base = source.replace(/\/[^/]*\.json$/, '').replace(/\/$/, '')
  }

  async load<T>(file: string): Promise<T> {
    if (!/^https?:\/\//.test(this.base)) return JSON.parse(await readFile(`${this.base}/${file}`, 'utf8')) as T
    const res = await fetch(`${this.base}/${file}`)
    if (!res.ok) throw new Error(`${file}: HTTP ${res.status}`)
    return (await res.json()) as T
  }

  index() {
    return this.load<FestspielenIndex>('index.json')
  }

  static clubs(index: FestspielenIndex, gender: Gender): string[] {
    const all = gender === 'w' ? index.districts.flatMap((d) => d.clubs) : Object.keys(index.clubDistricts)
    return [...new Set(all)].filter((c) => !c.startsWith('N.N.')).sort((a, b) => a.localeCompare(b, 'de'))
  }

  async women(index: FestspielenIndex, club: string): Promise<FestspielenData> {
    const district = index.districts.find((d) => d.clubs.includes(club))
    if (!district) return { updatedAt: index.updatedAt, games: [] }
    const { games } = await this.load<{ games: FestspielenGame[] }>(`d-${district.id}.json`)
    return { updatedAt: index.updatedAt, games: ClubFestspielen.relevant(games, club, 'w') }
  }

  async men(index: FestspielenIndex, og: number, club: string, h4a: FestspielenH4a, previous: FestspielenData | null = null): Promise<FestspielenData> {
    const known = previous?.leagues && Date.now() - Date.parse(previous.leagues.scannedAt) < FestspielenSource.SCAN_MS ? previous.leagues : null
    const leagues = known?.ids ?? (await this.menLeagues(index, og, club, h4a))
    const scannedAt = known?.scannedAt ?? new Date().toISOString()
    const games = new Map<string, FestspielenGame>()
    const queue = [...leagues]
    // Fehler bewusst nicht abfangen: eine fehlende Liga würde einen falschen Status ergeben
    const worker = async () => {
      for (let l = queue.shift(); l; l = queue.shift()) {
        for (const g of (await h4a.league(og, l.id)).games)
          games.set(g.id, {
            gID: g.id,
            sGID: g.reportId,
            lId: l.id,
            cat: l.cat,
            date: g.date,
            time: g.time,
            home: g.home,
            guest: g.guest,
            homeGoals: g.homeGoals == null ? null : String(g.homeGoals),
            guestGoals: g.guestGoals == null ? null : String(g.guestGoals),
            roster: null,
          })
      }
    }
    await Promise.all(Array.from({ length: 4 }, worker))
    const own = ClubFestspielen.relevant([...games.values()], club, 'm')
    const reports = await h4a.reports(own.filter((g) => g.sGID && g.homeGoals != null).map((g) => ({ sGID: g.sGID!, labels: { home: g.home, guest: g.guest } })))
    const roster = (r: ParsedReport) => {
      const side = (s: 'home' | 'guest') => r[s].players.map(({ nr, name }) => ({ nr, name }))
      return { home: side('home'), guest: side('guest') }
    }
    return {
      updatedAt: new Date().toISOString(),
      leagues: { ids: leagues.filter((l) => own.some((g) => g.lId === l.id)), scannedAt },
      games: own.map((g) => ({ ...g, roster: g.sGID && reports.has(g.sGID) ? roster(reports.get(g.sGID)!) : null })),
    }
  }

  /** alle Männer-Ligen (M, mA, mB) des Verbands und der Bezirke des Vereins */
  private async menLeagues(index: FestspielenIndex, og: number, club: string, h4a: FestspielenH4a) {
    const districts = index.clubDistricts[club] ?? []
    const lists = await Promise.all([undefined, ...districts].map((d) => h4a.leagues(og, d)))
    const ids = new Map<number, { id: number; cat: FestspielenCategory }>()
    for (const l of lists.flat()) {
      const cat = LeagueClass.category(l.short)
      if (cat && LeagueClass.gender(l.short) === 'm') ids.set(l.id, { id: l.id, cat })
    }
    return [...ids.values()]
  }
}
