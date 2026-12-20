<script setup lang="ts">
import { OfflineTrainerRepository } from '~/repositories/OfflineTrainerRepository'
import { TEAM_ROLES } from '#shared'
import type { TeamRecord } from '~/repositories/TrainerRepository'

const demo = useRuntimeConfig().public.demo
const repo = useTrainerRepo()
const toast = useToast()
const { data: teams, refresh } = await useAsyncData('my-teams', () => repo.listTeams(), { default: () => [] })
const user = demo ? ref(null) : useSupabaseUser()
const colorMode = useColorMode()
const modeItems = [
  { label: 'System', value: 'system' },
  { label: 'Hell', value: 'light' },
  { label: 'Dunkel', value: 'dark' },
]

async function remove(t: TeamRecord) {
  if (t.role !== 'owner') {
    // geteilte Mannschaft: nur austreten
    const me = await repo.currentUserId()
    if (!me || !confirm(`${t.teamName} verlassen? Du siehst sie danach nicht mehr.`)) return
    await repo.removeMember(t.id, me)
  } else {
    if (!confirm(`${t.teamName} entfernen? Notizen und Wurfbilder werden gelöscht – auch für alle, mit denen du sie teilst.`)) return
    await repo.removeTeam(t.id)
  }
  await refresh()
  toast.add({ title: `${t.teamName} entfernt` })
}
const { status: syncStatus } = useSync()
async function logout() {
  const pending = syncStatus.value.pending
  if (pending && !confirm(`${pending} Änderung(en) wurden noch nicht übertragen (kein Netz). Trotzdem abmelden? Sie werden beim nächsten Anmelden auf diesem Gerät übertragen.`)) return
  // zwischengespeicherte Daten gehören zum Account -> beim Abmelden vom Gerät entfernen
  if (repo instanceof OfflineTrainerRepository) repo.clearCache()
  await useSupabaseClient().auth.signOut()
  navigateTo('/login')
}
</script>

<template>
  <div>
    <AppHeader title="Einstellungen" back="/" />
    <main class="mx-auto max-w-2xl space-y-3 p-3">
      <SectionCard title="Account">
        <p v-if="demo" class="text-sm text-(--ui-text-muted)">Demo-Modus: keine Anmeldung, Daten nur in diesem Browser.</p>
        <div v-else class="flex items-center justify-between gap-2">
          <p class="truncate text-sm">{{ (user as any)?.email }}</p>
          <UButton color="neutral" variant="outline" icon="i-lucide-log-out" @click="logout">Abmelden</UButton>
        </div>
      </SectionCard>
      <SectionCard title="Meine Mannschaften">
        <ul class="divide-y divide-(--ui-border)">
          <li v-for="t in teams" :key="t.id" class="flex items-center gap-2 py-2">
            <div class="min-w-0 flex-1">
              <p class="truncate text-sm font-medium">{{ t.teamName }}</p>
              <p class="truncate text-xs text-(--ui-text-muted)">{{ t.leagueName }} {{ t.season }}<template v-if="t.role !== 'owner'"> · {{ TEAM_ROLES[t.role] }}</template></p>
            </div>
            <UButton color="error" variant="ghost" :icon="t.role === 'owner' ? 'i-lucide-trash-2' : 'i-lucide-log-out'" :aria-label="`${t.teamName} ${t.role === 'owner' ? 'entfernen' : 'verlassen'}`" @click="remove(t)" />
          </li>
        </ul>
        <UButton to="/teams/new" variant="soft" icon="i-lucide-plus" class="mt-2">Mannschaft hinzufügen</UButton>
      </SectionCard>
      <NotificationSettings />
      <SectionCard title="Darstellung">
        <USelect v-model="colorMode.preference" :items="modeItems" class="w-40" />
      </SectionCard>
      <InstallCard />
      <p class="text-center text-xs text-(--ui-text-muted)">Daten: handball4all · Festspiel-Regeln: Festspielen</p>
    </main>
  </div>
</template>
