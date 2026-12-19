<script setup lang="ts">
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

async function remove(id: string, name: string) {
  if (!confirm(`${name} entfernen? Deine Notizen zu den Spielen werden gelöscht.`)) return
  await repo.removeTeam(id)
  await refresh()
  toast.add({ title: `${name} entfernt` })
}
async function logout() {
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
              <p class="truncate text-xs text-(--ui-text-muted)">{{ t.leagueName }} {{ t.season }}</p>
            </div>
            <UButton color="error" variant="ghost" icon="i-lucide-trash-2" :aria-label="`${t.teamName} entfernen`" @click="remove(t.id, t.teamName)" />
          </li>
        </ul>
        <UButton to="/teams/new" variant="soft" icon="i-lucide-plus" class="mt-2">Mannschaft hinzufügen</UButton>
      </SectionCard>
      <NotificationSettings />
      <SectionCard title="Darstellung">
        <USelect v-model="colorMode.preference" :items="modeItems" class="w-40" />
      </SectionCard>
      <SectionCard title="Als App installieren">
        <p class="text-sm text-(--ui-text-muted)">iPhone: Teilen → „Zum Home-Bildschirm“. Android: Menü → „App installieren“.</p>
      </SectionCard>
      <p class="text-center text-xs text-(--ui-text-muted)">Daten: handball4all · Festspiel-Regeln: Festspielen</p>
    </main>
  </div>
</template>
