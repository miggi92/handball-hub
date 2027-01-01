<script setup lang="ts">
// Mannschaft teilen: Einladungslinks (Co-Trainer:in / Spieler:in), Mitglieder und Rollen
import { TEAM_ROLES, type MemberRole } from '#shared'
import type { InviteRecord, MemberRecord } from '~/repositories/TrainerRepository'
import { LinkShare } from '~/services/LinkShare'

const id = String(useRoute().params.id)
const repo = useTrainerRepo()
const toast = useToast()
const demo = repo.kind === 'local'
const { access, me, record } = useTeamAccess(id)
const owner = computed(() => access.value.manageMembers)

const { data: members, refresh: refreshMembers } = useAsyncData(`members-${id}`, () => repo.listMembers(id), { default: () => [] as MemberRecord[] })
const { data: invites, refresh: refreshInvites } = useAsyncData(`invites-${id}`, () => (owner.value ? repo.listInvites(id) : Promise.resolve([])), {
  default: () => [] as InviteRecord[],
  watch: [owner],
})

const roleItems = [
  { label: TEAM_ROLES.coach, value: 'coach' },
  { label: TEAM_ROLES.player, value: 'player' },
]
const rights: { role: MemberRole; icon: string; text: string }[] = [
  { role: 'coach', icon: 'i-lucide-clipboard-pen', text: 'sieht und bearbeitet alles: Spielnotizen, Spielerinfos, Spielzüge, Wurfbilder' },
  { role: 'player', icon: 'i-lucide-eye', text: 'sieht Spiele, Gegneranalysen, Spielzüge und Wurfbilder, kann Würfe erfassen – keine Notizen und Spielerinfos' },
]

const link = (i: InviteRecord) => `${window.location.origin}/einladung/${i.token}`
const busy = ref<string | null>(null)

async function invite(role: MemberRole) {
  busy.value = role
  try {
    // vorhandenen gültigen Link wiederverwenden, sonst neuen anlegen
    const inv = invites.value.find((i) => i.role === role) ?? (await repo.createInvite(id, role))
    await refreshInvites()
    await share(inv)
  } catch (e) {
    toast.add({ title: 'Einladung fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    busy.value = null
  }
}

async function share(i: InviteRecord) {
  const team = record.value?.teamName ?? 'unsere Mannschaft'
  const r = await new LinkShare(link(i)).share(`Trainerbank: ${team}`, `Komm als ${TEAM_ROLES[i.role]} zu ${team} auf der Trainerbank:`)
  if (r === 'copied') toast.add({ title: 'Link kopiert', description: 'Füge ihn z. B. in WhatsApp ein.', color: 'success', icon: 'i-lucide-copy' })
  if (r === 'failed') toast.add({ title: 'Link', description: link(i) })
}

async function removeInvite(i: InviteRecord) {
  await repo.removeInvite(i.id)
  await refreshInvites()
  toast.add({ title: 'Link gelöscht – er funktioniert nicht mehr' })
}

async function setRole(m: MemberRecord, role: MemberRole) {
  try {
    await repo.updateMemberRole(id, m.userId, role)
    await refreshMembers()
  } catch (e) {
    toast.add({ title: 'Ändern fehlgeschlagen', description: (e as Error).message, color: 'error' })
  }
}

async function removeMember(m: MemberRecord) {
  if (!confirm(`${label(m)} aus der Mannschaft entfernen?`)) return
  await repo.removeMember(id, m.userId)
  await refreshMembers()
}

async function leave() {
  if (!me.value || !confirm(`${record.value?.teamName ?? 'Mannschaft'} verlassen? Du siehst sie danach nicht mehr.`)) return
  await repo.removeMember(id, me.value)
  clearNuxtData('my-teams')
  await navigateTo('/')
}

const label = (m: MemberRecord) => m.name || m.email || 'Unbekannt'
const until = (iso: string) => new Date(iso).toLocaleDateString('de-DE', { day: 'numeric', month: 'short' })
</script>

<template>
  <div class="space-y-3">
    <UAlert v-if="demo" color="info" variant="subtle" icon="i-lucide-flask-conical" title="Nur mit Account" description="Im Demo-Modus liegen die Daten nur in diesem Browser – zum Teilen brauchst du einen Account." />

    <template v-else>
      <SectionCard v-if="owner" title="Einladen" description="Link verschicken, z. B. in die Mannschaftsgruppe">
        <div class="grid gap-2 sm:grid-cols-2">
          <UButton block icon="i-lucide-user-plus" :loading="busy === 'coach'" @click="invite('coach')">Co-Trainer:in einladen</UButton>
          <UButton block variant="soft" icon="i-lucide-users" :loading="busy === 'player'" @click="invite('player')">Spieler:innen einladen</UButton>
        </div>
        <ul class="mt-3 space-y-1.5 text-xs text-(--ui-text-muted)">
          <li v-for="r in rights" :key="r.role" class="flex gap-2">
            <UIcon :name="r.icon" class="mt-0.5 size-3.5 shrink-0" /><span><b class="font-semibold text-(--ui-text)">{{ TEAM_ROLES[r.role] }}</b> {{ r.text }}</span>
          </li>
        </ul>
        <div v-if="invites.length" class="mt-4">
          <p class="mb-1 text-xs font-medium text-(--ui-text-muted)">Aktive Links (mehrfach nutzbar)</p>
          <ul class="divide-y divide-(--ui-border)">
            <li v-for="i in invites" :key="i.id" class="flex items-center gap-2 py-1.5 text-sm">
              <UIcon name="i-lucide-link" class="size-4 shrink-0 text-(--ui-text-muted)" />
              <span class="min-w-0 flex-1 truncate">{{ TEAM_ROLES[i.role] }} · gültig bis {{ until(i.expiresAt) }}</span>
              <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-share-2" aria-label="Link teilen" @click="share(i)" />
              <UButton size="xs" variant="ghost" color="error" icon="i-lucide-trash-2" aria-label="Link löschen" @click="removeInvite(i)" />
            </li>
          </ul>
        </div>
      </SectionCard>

      <SectionCard title="Mitglieder" :description="owner ? undefined : `Du bist ${access.label}`">
        <ul class="divide-y divide-(--ui-border)">
          <li class="flex items-center gap-2 py-2 text-sm">
            <UIcon name="i-lucide-crown" class="size-4 text-(--ui-primary)" />
            <span class="flex-1">{{ owner ? 'Du' : 'Trainer:in' }}</span>
            <UBadge color="primary" variant="soft">{{ TEAM_ROLES.owner }}</UBadge>
          </li>
          <li v-for="m in members" :key="m.userId" class="flex items-center gap-2 py-2 text-sm">
            <UIcon :name="m.role === 'coach' ? 'i-lucide-clipboard-pen' : 'i-lucide-user'" class="size-4 text-(--ui-text-muted)" />
            <span class="min-w-0 flex-1">
              <span class="block truncate">{{ m.userId === me ? 'Du' : label(m) }}</span>
              <span v-if="m.name && m.email && m.userId !== me" class="block truncate text-xs text-(--ui-text-muted)">{{ m.email }}</span>
            </span>
            <template v-if="owner">
              <USelect :model-value="m.role" :items="roleItems" size="xs" class="w-32" @update:model-value="(r) => setRole(m, r as MemberRole)" />
              <UButton size="xs" variant="ghost" color="error" icon="i-lucide-user-minus" :aria-label="`${label(m)} entfernen`" @click="removeMember(m)" />
            </template>
            <UBadge v-else color="neutral" variant="soft">{{ TEAM_ROLES[m.role] }}</UBadge>
          </li>
        </ul>
        <p v-if="owner && !members.length" class="pt-1 text-sm text-(--ui-text-muted)">Noch niemand eingeladen.</p>
      </SectionCard>

      <UButton v-if="!owner" block color="error" variant="soft" icon="i-lucide-log-out" @click="leave">Mannschaft verlassen</UButton>
    </template>
  </div>
</template>
