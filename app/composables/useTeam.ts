// Alles zu einer betreuten Mannschaft: Datensatz, Liga (Spielplan/Tabelle), Saison-Statistik.
// Mehrere Seiten rufen useTeam(id) auf und teilen sich die Daten über gleiche Keys.
import { isPlayed, parseTeam, type Game } from '#shared'

export function useTeam(id: MaybeRefOrGetter<string>) {
  const repo = useTrainerRepo()
  const teamId = computed(() => toValue(id))

  const team = useAsyncData(() => `team-${teamId.value}`, () => repo.getTeam(teamId.value), { watch: [teamId] })
  const record = computed(() => team.data.value ?? null)

  const league = useAsyncData(
    () => `league-${record.value?.og}-${record.value?.leagueId}`,
    async () => (record.value ? useH4a(record.value.og).league(record.value.leagueId) : null),
    { watch: [record] },
  )
  const stats = useAsyncData(
    () => `stats-${record.value?.og}-${record.value?.leagueId}`,
    async () => (record.value ? useH4a(record.value.og).stats(record.value.leagueId) : null),
    { watch: [record], lazy: true },
  )

  const name = computed(() => record.value?.teamName ?? '')
  const games = computed<Game[]>(() => (league.data.value?.games ?? []).filter((g) => g.home === name.value || g.guest === name.value))
  const played = computed(() => games.value.filter(isPlayed))
  const upcoming = computed(() => games.value.filter((g) => !isPlayed(g)))
  const tableRow = computed(() => league.data.value?.table.find((r) => r.short === name.value) ?? null)
  const season = computed(() => stats.data.value?.teams[name.value] ?? null)
  const opponents = computed(() => (league.data.value?.teams ?? []).filter((t) => t !== name.value))
  const club = computed(() => record.value?.club ?? parseTeam(name.value).club)

  return { team, record, league, stats, name, club, games, played, upcoming, tableRow, season, opponents }
}
