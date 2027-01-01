<script setup lang="ts">
// Rahmen für alle Seiten einer Mannschaft: Kopf mit Reitern, Inhalt als Unterseite
const route = useRoute()
const id = computed(() => String(route.params.id))
const { record, league, team } = useTeam(id)

const base = computed(() => `/teams/${id.value}`)
const tabs = computed(() => [
  { label: 'Übersicht', to: base.value, icon: 'i-lucide-layout-dashboard', exact: true },
  { label: 'Spiele', to: `${base.value}/spiele`, icon: 'i-lucide-calendar' },
  { label: 'Kader', to: `${base.value}/kader`, icon: 'i-lucide-users' },
  { label: 'Gegner', to: `${base.value}/gegner`, icon: 'i-lucide-scan-search' },
  { label: 'Spielzüge', to: `${base.value}/spielzuege`, icon: 'i-lucide-route' },
  { label: 'Rückblick', to: `${base.value}/rueckblick`, icon: 'i-lucide-megaphone' },
  { label: 'Festspielen', to: `${base.value}/festspielen`, icon: 'i-lucide-lock' },
])
// Detailseiten (Spiel, einzelner Gegner) zeigen einen Zurück-Pfeil statt der Reiter
const detail = computed(() => /\/(spiel\/|live\/|gegner\/.+|spielzuege\/.+|teilen$)/.test(route.path))
const back = computed(() => (route.path.endsWith('/teilen') ? base.value : route.path.includes('/spielzuege/') ? `${base.value}/spielzuege` : route.path.includes('/gegner/') ? `${base.value}/gegner` : route.path.includes('/spiel/') || route.path.includes('/live/') ? `${base.value}/spiele` : '/'))
const isActive = (t: { to: string; exact?: boolean }) => (t.exact ? route.path === t.to : route.path.startsWith(t.to))
</script>

<template>
  <div>
    <AppHeader :title="record?.teamName ?? 'Mannschaft'" :subtitle="league.data.value?.name ?? record?.leagueName" :back="back">
      <template v-if="record && !route.path.endsWith('/teilen')" #actions>
        <UButton
          :to="`${base}/teilen`"
          :icon="record.role === 'owner' ? 'i-lucide-user-plus' : 'i-lucide-users'"
          color="neutral"
          variant="ghost"
          class="text-white hover:bg-white/10"
          :aria-label="record.role === 'owner' ? 'Mannschaft teilen' : 'Mitglieder'"
        />
      </template>
      <template v-if="!detail" #bottom>
        <nav class="mx-auto flex max-w-2xl gap-1 overflow-x-auto px-2 pb-2 [scrollbar-width:none]">
          <NuxtLink
            v-for="t in tabs"
            :key="t.to"
            :to="t.to"
            class="flex shrink-0 items-center gap-1.5 rounded-full px-3 py-1.5 text-sm"
            :class="isActive(t) ? 'bg-white font-semibold text-(--color-court)' : 'text-white/80'"
          >
            <UIcon :name="t.icon" class="size-4" />{{ t.label }}
          </NuxtLink>
        </nav>
      </template>
    </AppHeader>
    <main class="safe-bottom mx-auto max-w-2xl p-3">
      <UAlert v-if="team.status.value === 'success' && !record" color="error" title="Mannschaft nicht gefunden" />
      <UAlert v-else-if="league.error.value" color="error" icon="i-lucide-wifi-off" title="handball4all nicht erreichbar" :description="league.error.value.message" class="mb-3" />
      <NuxtPage v-if="record" />
    </main>
  </div>
</template>
