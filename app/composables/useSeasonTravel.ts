// Gefahrene Kilometer einer Mannschaft; die PLZ-Tabelle wird erst bei Bedarf nachgeladen
import { SeasonTravel, TravelDistance, type PostalCoords } from '#shared'

export function useSeasonTravel(id: MaybeRefOrGetter<string>) {
  const { name, games, season } = useTeam(id)
  const { data: coords } = useAsyncData('plz-coords', async () => (await import('#shared/geo/plz.json')).default as PostalCoords, { lazy: true, deep: false })

  const startPoints = computed(() => SeasonTravel.startPoints(name.value, games.value))
  const chosen = ref<string>()
  /** PLZ des Startorts (Vorgabe: häufigste Heimhalle) */
  const start = computed({
    get: () => chosen.value ?? startPoints.value[0]?.postal ?? '',
    set: (v: string) => (chosen.value = v),
  })
  const travel = computed(() => (coords.value && season.value && start.value ? SeasonTravel.summary(season.value.games, start.value, new TravelDistance(coords.value)) : null))
  return { startPoints, start, travel }
}
