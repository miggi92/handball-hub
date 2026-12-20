// Rolle des angemeldeten Nutzers in einer Mannschaft und was er darf
import { TeamAccess } from '#shared'

export function useTeamAccess(id: MaybeRefOrGetter<string>) {
  const { record } = useTeam(id)
  const repo = useTrainerRepo()
  const { data: me } = useAsyncData('current-user-id', () => repo.currentUserId())
  const access = computed(() => new TeamAccess(record.value?.role ?? 'player'))
  return { access, me, record }
}
