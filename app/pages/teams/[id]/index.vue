<script setup lang="ts">
// Übersicht: nächstes Spiel, Form, letzte Ergebnisse, Tabelle
const route = useRoute()
const id = String(route.params.id)
const { name, upcoming, played, league, tableRow, season, stats } = useTeam(id)
const next = computed(() => upcoming.value[0] ?? null)
const opponentOf = (g: { home: string; guest: string }) => (g.home === name.value ? g.guest : g.home)
const lastGames = computed(() => [...played.value].reverse().slice(0, 3))
</script>

<template>
  <div class="space-y-3">
    <NextGameCard v-if="next" :game="next" :team="name" :opponent-to="`/teams/${id}/gegner/${encodeURIComponent(opponentOf(next))}`" :live-to="`/teams/${id}/live/${next.id}`" />

    <div v-if="tableRow" class="grid grid-cols-3 gap-2">
      <StatTile label="Platz" :value="`${tableRow.rank}.`" :hint="`von ${league.data.value?.table.length}`" />
      <StatTile label="Punkte" :value="`${tableRow.pointsPlus}:${tableRow.pointsMinus}`" :hint="`${tableRow.played} Spiele`" />
      <StatTile label="Tore" :value="signed(tableRow.goalsFor - tableRow.goalsAgainst)" :hint="`${tableRow.goalsFor}:${tableRow.goalsAgainst}`" />
    </div>

    <SectionCard v-if="season?.form.length" title="Form">
      <FormStrip :rows="season.form" />
      <template #actions>
        <UButton :to="`/teams/${id}/kader`" size="xs" variant="ghost" trailing-icon="i-lucide-chevron-right">Saison-Analyse</UButton>
      </template>
    </SectionCard>
    <USkeleton v-else-if="stats.status.value === 'pending'" class="h-16 w-full rounded-2xl" />

    <SectionCard v-if="lastGames.length" title="Letzte Spiele">
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="g in lastGames" :key="g.id" :game="g" :perspective="name" :to="`/teams/${id}/spiel/${g.id}`" />
      </div>
    </SectionCard>

    <SectionCard v-if="league.data.value" title="Tabelle" :description="league.data.value.updated ? `Stand ${league.data.value.updated}` : undefined">
      <LeagueTable :rows="league.data.value.table" :highlight="name" :link-to="(s: string) => (s === name ? undefined : `/teams/${id}/gegner/${encodeURIComponent(s)}`)" />
    </SectionCard>
    <USkeleton v-else class="h-64 w-full rounded-2xl" />
  </div>
</template>
