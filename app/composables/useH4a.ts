import { H4aApi } from '~/services/H4aApi'

const clients = new Map<number, H4aApi>()

/** API-Client für einen Verband (og). */
export function useH4a(og?: number) {
  const id = og ?? Number(useRuntimeConfig().public.defaultOg)
  if (!clients.has(id)) clients.set(id, new H4aApi(id))
  return clients.get(id)!
}
