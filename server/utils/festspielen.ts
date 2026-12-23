// Gecachte Abfragen für den Festspiel-Status (Frauen: Festspielen-Projekt, Männer: handball4all)
import type { H3Event } from 'h3'
import type { Gender } from '#shared'
import { FestspielenSource, type FestspielenData } from '../services/FestspielenSource'
import { FestspielenStore } from '../services/FestspielenStore'

const source = () => new FestspielenSource(String(useRuntimeConfig().festspielenDataUrl))

const cachedFestspielenIndex = defineCachedFunction(() => source().index(), {
  name: 'festspielen-index',
  maxAge: 60 * 30,
  swr: true,
  getKey: () => 'index',
})

const unavailable = (e: unknown) =>
  createError({ statusCode: 502, statusMessage: 'Festspielen-Daten nicht erreichbar', message: `Festspielen-Daten nicht erreichbar (${(e as Error).message})` })

export async function festspielenIndex() {
  try {
    return await cachedFestspielenIndex()
  } catch (e) {
    throw unavailable(e)
  }
}

const cachedWomen = defineCachedFunction(async (club: string) => source().women(await festspielenIndex(), club), {
  name: 'festspielen-w',
  maxAge: 60 * 10,
  swr: true,
  getKey: (club: string) => encodeURIComponent(club),
})

const running = new Map<string, Promise<FestspielenData>>()

/** Männer neu ermitteln und dauerhaft speichern; gleichzeitige Anfragen teilen sich einen Lauf */
function refreshMen(event: H3Event, store: FestspielenStore, key: string, og: number, club: string, previous: FestspielenData | null) {
  const active = running.get(key)
  if (active) return active
  const run = (async () => {
    const data = await source().men(
      await festspielenIndex(),
      og,
      club,
      // Spielpläne ohne Zwischenspeicher: sonst käme beim Erneuern wieder ein alter Stand heraus
      { leagues: cachedLeagues, league: (o, id) => h4a.league(o, id), reports: (items) => reportStore(event).getMany(items) },
      previous,
    )
    if (data.games.length) await store.save(key, data)
    return data
  })().finally(() => running.delete(key))
  running.set(key, run)
  return run
}

/**
 * Festspiel-Daten eines Vereins. Männer: der gespeicherte Stand kommt sofort, auch wenn er alt ist (stale) –
 * die App fragt dann mit fresh nach und tauscht ihn aus.
 */
export async function festspielenData(event: H3Event, og: number, club: string, gender: Gender, fresh = false) {
  try {
    if (gender === 'w') return { ...(await cachedWomen(club)), stale: false }
    const store = new FestspielenStore(adminDb(event))
    const key = `m-${og}-${club}`
    const stored = await store.get(key)
    const stale = !!stored && FestspielenStore.isStale(stored)
    const { updatedAt, games } = stored && !(stale && fresh) ? stored : await refreshMen(event, store, key, og, club, stored)
    return { updatedAt, games, stale: stale && !fresh }
  } catch (e) {
    throw unavailable(e)
  }
}

export function genderParam(v: unknown): Gender {
  if (v !== 'm' && v !== 'w') throw createError({ statusCode: 400, statusMessage: 'Ungültiger Parameter: gender (m oder w)' })
  return v
}
