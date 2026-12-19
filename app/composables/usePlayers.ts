// Vom Trainer gepflegte Spielerinfos (Position, Jahrgang, U21 …) für einen oder mehrere Vereine.
import { nameKey, parseTeam, type PlayerMeta } from '#shared'
import { emptyPlayer, type PlayerRecord } from '~/repositories/TrainerRepository'

export function usePlayers(teams: MaybeRefOrGetter<string[]>) {
  const repo = useTrainerRepo()
  const clubs = computed(() => [...new Set(toValue(teams).filter((t): t is string => !!t).map((t) => parseTeam(t).club))].sort())
  const { data, refresh } = useAsyncData(() => `players-${clubs.value.join('|')}`, () => repo.listPlayers(clubs.value), {
    watch: [clubs],
    default: () => [] as PlayerRecord[],
  })

  /** nameKey -> Infos (für die Analyse-Klassen) */
  const metaFor = (team: string) => {
    const club = parseTeam(team).club
    const map = new Map<string, PlayerMeta>()
    for (const p of data.value ?? []) if (p.club === club) map.set(p.nameKey, p)
    return map
  }

  const get = (team: string, name: string): PlayerRecord => {
    const club = parseTeam(team).club
    const key = nameKey(name)
    return data.value?.find((p) => p.club === club && p.nameKey === key) ?? emptyPlayer(club, name, key)
  }

  async function save(p: PlayerRecord) {
    await repo.savePlayer(p)
    await refresh()
  }

  return { players: data, metaFor, get, save, refresh }
}
