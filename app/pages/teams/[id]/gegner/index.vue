<script setup lang="ts">
// Alle Gegner der Liga mit Kennzahlen und nächstem Termin
const id = String(useRoute().params.id)
const { name, opponents, league, stats, upcoming } = useTeam(id)
const rows = computed(() =>
  opponents.value
    .map((t) => {
      const s = stats.data.value?.teams[t]
      const table = league.data.value?.table.find((r) => r.short === t)
      const next = upcoming.value.find((g) => g.home === t || g.guest === t)
      const top = s?.players[0]
      return { team: t, s, table, next, top }
    })
    .sort((a, b) => (a.table?.rank ?? 99) - (b.table?.rank ?? 99)),
)
</script>

<template>
  <div class="space-y-2">
    <p v-if="stats.status.value === 'pending'" class="text-center text-xs text-(--ui-text-muted)">Spielberichte werden ausgewertet …</p>
    <NuxtLink
      v-for="r in rows"
      :key="r.team"
      :to="`/teams/${id}/gegner/${encodeURIComponent(r.team)}`"
      class="block rounded-2xl bg-(--ui-bg) p-3 ring ring-(--ui-border) active:scale-[.99]"
    >
      <div class="flex items-center gap-3">
        <span class="tabular w-7 text-center text-lg font-bold text-(--ui-text-muted)">{{ r.table?.rank ?? '–' }}</span>
        <div class="min-w-0 flex-1">
          <p class="truncate font-semibold">{{ r.team }}</p>
          <p v-if="r.next" class="text-xs text-bank-600 dark:text-bank-400">
            <UIcon name="i-lucide-calendar" class="size-3 align-[-1px]" /> {{ r.next.home === name ? 'Heim' : 'Auswärts' }} am {{ fmtDate(r.next.date) }}
          </p>
        </div>
        <FormStrip v-if="r.s" :rows="r.s.form.slice(-3)" />
        <UIcon name="i-lucide-chevron-right" class="size-4 text-(--ui-text-dimmed)" />
      </div>
      <div v-if="r.s" class="tabular mt-2 grid grid-cols-3 gap-2 text-xs text-(--ui-text-muted)">
        <span>Tore/Sp <b class="text-(--ui-text)">{{ perGame(r.s.goalsFor, r.s.played) }}:{{ perGame(r.s.goalsAgainst, r.s.played) }}</b></span>
        <span>7m <b class="text-(--ui-text)">{{ quote(r.s.sevenMGoals, r.s.sevenMAttempts) }}</b></span>
        <span>2'/Sp <b class="text-(--ui-text)">{{ perGame(r.s.twoMin, r.s.withReport) }}</b></span>
        <span v-if="r.top" class="col-span-3 truncate">Top: <b class="text-(--ui-text)">{{ r.top.name }}</b> ({{ r.top.goals }} Tore)</span>
      </div>
    </NuxtLink>
  </div>
</template>
