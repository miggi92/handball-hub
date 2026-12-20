<script setup lang="ts">
// Nächstes Spiel: Gegner, Datum, Halle mit Navigation
import { H4A, type Game } from '#shared'

const props = defineProps<{ game: Game; team: string; opponentTo?: string; liveTo?: string }>()
const home = computed(() => props.game.home === props.team)
const opponent = computed(() => (home.value ? props.game.guest : props.game.home))
const days = computed(() => daysUntil(props.game.date))
const when = computed(() => (days.value === 0 ? 'Heute' : days.value === 1 ? 'Morgen' : days.value > 1 ? `in ${days.value} Tagen` : ''))
</script>

<template>
  <div class="rounded-2xl bg-(--color-court) p-4 text-white">
    <div class="flex items-center justify-between text-xs text-white/70">
      <span>Nächstes Spiel · {{ home ? 'Heimspiel' : 'Auswärts' }}</span>
      <UBadge v-if="when" color="primary" variant="solid" size="sm">{{ when }}</UBadge>
    </div>
    <p class="mt-2 text-lg font-bold leading-tight">{{ home ? 'vs' : '@' }} {{ opponent }}</p>
    <p class="text-sm text-white/80">{{ fmtDateLong(game.date) }} · {{ game.time }} Uhr</p>
    <a :href="H4A.mapsUrl(game.venue)" target="_blank" rel="noopener" class="mt-3 flex items-center gap-2 rounded-lg bg-white/10 p-2 text-sm">
      <UIcon name="i-lucide-map-pin" class="size-4 shrink-0" />
      <span class="min-w-0 flex-1 truncate">{{ game.venue.name }}<template v-if="game.venue.street">, {{ game.venue.street }}</template>, {{ game.venue.postal }} {{ game.venue.town }}</span>
      <UIcon name="i-lucide-navigation" class="size-4 shrink-0" />
    </a>
    <div v-if="opponentTo || liveTo" class="mt-3 flex gap-2">
      <UButton v-if="opponentTo" :to="opponentTo" color="primary" block class="flex-1" icon="i-lucide-scan-search">Gegner analysieren</UButton>
      <UButton v-if="liveTo" :to="liveTo" :color="days <= 0 ? 'primary' : 'neutral'" :variant="days <= 0 ? 'solid' : 'soft'" block class="flex-1" icon="i-lucide-radio">Live erfassen</UButton>
    </div>
  </div>
</template>
