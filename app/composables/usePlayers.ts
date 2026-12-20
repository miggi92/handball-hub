// Vom Trainer gepflegte Spielerinfos (Position, Jahrgang, U21 …) für einen oder mehrere Vereine.
// Bei geteilten Mannschaften gehören sie dem Account der Mannschaft (Co-Trainer:innen pflegen mit, Spieler:innen sehen sie nicht).
import { TeamAccess, nameKey, parseTeam, type PlayerMeta } from '#shared'
import { emptyPlayer, type PlayerRecord, type TeamRecord } from '~/repositories/TrainerRepository'

export function usePlayers(teams: MaybeRefOrGetter<string[]>) {
  const repo = useTrainerRepo()
  const route = useRoute()
  // Mannschaft der aktuellen Seite (von useTeam geladen)
  const { data: team } = useNuxtData<TeamRecord | null>(`team-${String(route.params.id ?? '')}`)
  const owner = computed(() => team.value?.ownerId ?? null)
  const allowed = computed(() => (team.value ? new TeamAccess(team.value.role).playerInfo : true))
  const clubs = computed(() => [...new Set(toValue(teams).filter((t): t is string => !!t).map((t) => parseTeam(t).club))].sort())
  const { data, refresh } = useAsyncData(() => `players-${owner.value}-${clubs.value.join('|')}`, () => (allowed.value ? repo.listPlayers(clubs.value, owner.value) : Promise.resolve([])), {
    watch: [clubs, owner],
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
    await repo.savePlayer(p, owner.value)
    await refresh()
  }

  return { players: data, metaFor, get, save, refresh, canEdit: allowed }
}
