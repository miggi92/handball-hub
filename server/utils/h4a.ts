// Gemeinsame Server-Helfer: h4a-Client, Report-Cache und gecachte Abfragen.
// (server/utils wird von Nitro automatisch importiert)
import type { H3Event } from 'h3'
import { serverSupabaseServiceRole } from '#supabase/server'
import { TeamSeasonAnalyzer } from '#shared'
import { H4aClient } from '../services/H4aClient'
import { ReportStore } from '../services/ReportStore'

export const h4a = new H4aClient()

/** Supabase mit Secret Key – nur wenn konfiguriert, sonst läuft der Cache nur im Speicher. */
export function adminDb(event: H3Event) {
  const cfg = useRuntimeConfig().supabase as { secretKey?: string; serviceKey?: string } | undefined
  if (!cfg?.secretKey && !cfg?.serviceKey) return null
  try {
    return serverSupabaseServiceRole(event)
  } catch {
    return null
  }
}

export const reportStore = (event: H3Event) => new ReportStore(h4a, adminDb(event))

export const cachedOrgs = defineCachedFunction((og: number) => h4a.orgs(og), {
  name: 'h4a-orgs',
  maxAge: 60 * 60 * 24,
  getKey: (og: number) => String(og),
})

export const cachedLeagues = defineCachedFunction((og: number, district?: number) => h4a.leagues(og, district), {
  name: 'h4a-leagues',
  maxAge: 60 * 60 * 12,
  getKey: (og: number, district?: number) => `${og}-${district ?? ''}`,
})

export const cachedLeague = defineCachedFunction((og: number, id: number) => h4a.league(og, id), {
  name: 'h4a-league',
  maxAge: 60 * 10,
  swr: true,
  getKey: (og: number, id: number) => `${og}-${id}`,
})

/** Laufende Spiele einer Liga mit Ticker-Token – kurz gecacht, damit der Live-Modus schnell merkt, wann es losgeht */
export const cachedLiveGames = defineCachedFunction(
  async (og: number, id: number) => {
    const league = await h4a.league(og, id)
    return league.games.filter((g) => g.ticker).map((g) => ({ id: g.id, ticker: g.ticker!, homeGoals: g.homeGoals, guestGoals: g.guestGoals }))
  },
  { name: 'h4a-live', maxAge: 30, getKey: (og: number, id: number) => `${og}-${id}` },
)

export const cachedTicker = defineCachedFunction((token: string) => h4a.ticker(token), {
  name: 'h4a-ticker',
  maxAge: 10,
  getKey: (token: string) => token,
})

/** Saison-Auswertung aller Mannschaften einer Liga (ohne Einzelspiel-Analysen, die wären zu groß). */
export const cachedLeagueStats = defineCachedFunction(
  async (event: H3Event, og: number, id: number) => {
    const league = await cachedLeague(og, id)
    const played = league.games.filter((g) => g.reportId && g.homeGoals != null)
    const reports = await reportStore(event).getMany(played.map((g) => ({ sGID: g.reportId!, labels: { home: g.home, guest: g.guest } })))
    const strip = <T extends { analysis?: unknown }>({ analysis, ...rest }: T) => rest
    const teams = Object.fromEntries(
      league.teams.map((t) => {
        const s = TeamSeasonAnalyzer.analyze(t, league.games, reports)
        return [t, { ...s, games: s.games.map(strip), form: s.form.map(strip) }]
      }),
    )
    return { leagueId: id, games: played.length, reports: reports.size, teams }
  },
  { name: 'h4a-stats', maxAge: 60 * 10, swr: true, getKey: (_e: H3Event, og: number, id: number) => `${og}-${id}` },
)

export function intParam(v: unknown, name: string) {
  const n = Number(v)
  if (!Number.isInteger(n) || n <= 0) throw createError({ statusCode: 400, statusMessage: `Ungültiger Parameter: ${name}` })
  return n
}
