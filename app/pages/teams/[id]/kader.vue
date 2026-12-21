<script setup lang="ts">
// Eigene Mannschaft: Saison-Analyse + Spielerliste mit Infos
const id = String(useRoute().params.id)
const { name, season, stats } = useTeam(id)
</script>

<template>
  <div>
    <SeasonOverview v-if="season" :season="season" :team="name" :league="stats.data.value?.teams" />
    <div v-else-if="stats.status.value === 'pending'" class="space-y-3">
      <p class="text-center text-sm text-(--ui-text-muted)">Spielberichte werden ausgewertet …</p>
      <USkeleton v-for="i in 3" :key="i" class="h-32 w-full rounded-2xl" />
    </div>
    <UAlert v-else-if="stats.error.value" color="error" title="Auswertung fehlgeschlagen" :description="stats.error.value.message" />
  </div>
</template>
