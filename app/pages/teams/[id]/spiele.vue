<script setup lang="ts">
// Alle Spiele der Mannschaft: kommende mit Halle, gespielte mit Link zur Analyse
const id = String(useRoute().params.id)
const { name, upcoming, played } = useTeam(id)
const view = ref<'kommend' | 'gespielt'>('kommend')
const items = [
  { label: 'Kommend', value: 'kommend' },
  { label: 'Gespielt', value: 'gespielt' },
]
</script>

<template>
  <div class="space-y-3">
    <UTabs v-model="view" :items="items" :content="false" class="w-full" />
    <SectionCard v-if="view === 'kommend'">
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="g in upcoming" :key="g.id" :game="g" :perspective="name" :to="`/teams/${id}/gegner/${encodeURIComponent(g.home === name ? g.guest : g.home)}`" />
      </div>
      <p v-if="!upcoming.length" class="py-4 text-center text-sm text-(--ui-text-muted)">Keine offenen Spiele.</p>
    </SectionCard>
    <SectionCard v-else>
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="g in [...played].reverse()" :key="g.id" :game="g" :perspective="name" :to="`/teams/${id}/spiel/${g.id}`" />
      </div>
      <p v-if="!played.length" class="py-4 text-center text-sm text-(--ui-text-muted)">Noch keine Spiele.</p>
    </SectionCard>
  </div>
</template>
