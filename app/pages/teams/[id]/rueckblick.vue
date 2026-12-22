<script setup lang="ts">
// Saison-Rückblick für Social Media
const id = String(useRoute().params.id)
const { season, stats } = useTeam(id)
</script>

<template>
  <div>
    <SeasonRecapView v-if="season?.played" :team-id="id" :season="season" />
    <UAlert v-else-if="season" color="neutral" variant="soft" icon="i-lucide-calendar" title="Noch keine Spiele gespielt" />
    <div v-else-if="stats.status.value === 'pending'" class="space-y-3">
      <p class="text-center text-sm text-(--ui-text-muted)">Spielberichte werden ausgewertet …</p>
      <USkeleton v-for="i in 3" :key="i" class="h-32 w-full rounded-2xl" />
    </div>
    <UAlert v-else-if="stats.error.value" color="error" title="Auswertung fehlgeschlagen" :description="stats.error.value.message" />
  </div>
</template>
