// Gecachte Abfragen für den Festspiel-Status (Frauen: Festspielen-Projekt, Männer: handball4all)
import type { H3Event } from 'h3'
import type { Gender } from '#shared'
import { FestspielenSource } from '../services/FestspielenSource'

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

export const cachedFestspielen = defineCachedFunction(
  async (event: H3Event, og: number, club: string, gender: Gender) => {
    const index = await festspielenIndex()
    try {
      if (gender === 'w') return await source().women(index, club)
      return await source().men(index, og, club, {
        leagues: cachedLeagues,
        league: cachedLeague,
        reports: (items) => reportStore(event).getMany(items),
      })
    } catch (e) {
      throw unavailable(e)
    }
  },
  {
    name: 'festspielen',
    maxAge: 60 * 10,
    swr: true,
    getKey: (_e: H3Event, og: number, club: string, gender: Gender) => `${gender}-${og}-${encodeURIComponent(club)}`,
  },
)

export function genderParam(v: unknown): Gender {
  if (v !== 'm' && v !== 'w') throw createError({ statusCode: 400, statusMessage: 'Ungültiger Parameter: gender (m oder w)' })
  return v
}
