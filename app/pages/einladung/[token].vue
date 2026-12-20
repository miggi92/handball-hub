<script setup lang="ts">
// Einladungslink: Mannschaft und Rolle zeigen, Namen angeben, beitreten (Login vorher per Middleware)
import { TEAM_ROLES } from '#shared'

const token = String(useRoute().params.token)
const repo = useTrainerRepo()
const toast = useToast()
const { data: info, status, error } = useAsyncData(`invite-${token}`, () => repo.inviteInfo(token))
const user = repo.kind === 'local' ? ref(null) : useSupabaseUser()
const name = ref('')
const joining = ref(false)

async function join() {
  joining.value = true
  try {
    const teamId = await repo.acceptInvite(token, name.value)
    clearNuxtData('my-teams')
    toast.add({ title: `Willkommen bei ${info.value?.teamName ?? 'der Mannschaft'}`, color: 'success', icon: 'i-lucide-party-popper' })
    await navigateTo(`/teams/${teamId}`)
  } catch (e) {
    toast.add({ title: 'Beitreten fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    joining.value = false
  }
}
</script>

<template>
  <div>
    <AppHeader title="Einladung" back="/" />
    <main class="mx-auto max-w-md space-y-3 p-3">
      <USkeleton v-if="status === 'pending'" class="h-40 w-full rounded-2xl" />
      <UAlert v-else-if="error" color="error" title="Einladung konnte nicht geladen werden" :description="error.message" />
      <UAlert v-else-if="!info" color="error" icon="i-lucide-link-2-off" title="Einladung nicht gefunden" description="Der Link wurde gelöscht oder ist falsch. Frag nach einem neuen Link." />
      <UAlert v-else-if="info.expired" color="warning" icon="i-lucide-clock" title="Einladung abgelaufen" description="Frag nach einem neuen Link." />
      <SectionCard v-else>
        <div class="space-y-4 text-center">
          <AppLogo :size="48" />
          <div>
            <p class="text-sm text-(--ui-text-muted)">Du wurdest eingeladen als</p>
            <p class="text-lg font-semibold">{{ TEAM_ROLES[info.role] }}</p>
            <p class="mt-1 text-sm">bei <b>{{ info.teamName }}</b></p>
            <p class="text-xs text-(--ui-text-muted)">{{ info.leagueName }}</p>
          </div>
          <UFormField label="Dein Name" description="So sehen dich die anderen in der Mitgliederliste." class="text-left">
            <UInput v-model="name" :placeholder="(user as any)?.email ?? 'Vorname'" autocomplete="given-name" class="w-full" />
          </UFormField>
          <UButton block size="lg" icon="i-lucide-log-in" :loading="joining" @click="join">Beitreten</UButton>
        </div>
      </SectionCard>
    </main>
  </div>
</template>
