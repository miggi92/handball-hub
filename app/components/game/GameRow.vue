<script setup lang="ts">
// Ein Spiel in Listen, aus Sicht einer Mannschaft (perspective)
import { isPlayed, type Game } from '#shared'
import { NuxtLink } from '#components'

const props = defineProps<{ game: Game; perspective?: string; to?: string }>()
const played = computed(() => isPlayed(props.game))
const home = computed(() => props.game.home === props.perspective)
const result = computed<'S' | 'U' | 'N' | null>(() => {
  if (!played.value || !props.perspective) return null
  const own = home.value ? props.game.homeGoals! : props.game.guestGoals!
  const opp = home.value ? props.game.guestGoals! : props.game.homeGoals!
  return own > opp ? 'S' : own < opp ? 'N' : 'U'
})
</script>

<template>
  <component :is="to ? NuxtLink : 'div'" :to="to" class="flex items-center gap-3 py-2.5" :class="to && 'active:bg-(--ui-bg-elevated)'">
    <div class="w-12 shrink-0 text-center text-xs leading-tight text-(--ui-text-muted)">
      <p class="font-medium">{{ fmtDate(game.date).split(',')[0] }}</p>
      <p>{{ game.date.slice(8, 10) }}.{{ game.date.slice(5, 7) }}.</p>
      <p>{{ game.time }}</p>
    </div>
    <div class="min-w-0 flex-1 text-sm">
      <p class="truncate" :class="game.home === perspective && 'font-semibold'">{{ game.home }}</p>
      <p class="truncate" :class="game.guest === perspective && 'font-semibold'">{{ game.guest }}</p>
      <p v-if="!played && game.venue.town" class="truncate text-xs text-(--ui-text-muted)">
        <UIcon name="i-lucide-map-pin" class="size-3 align-[-1px]" /> {{ game.venue.name }}, {{ game.venue.town }}
      </p>
    </div>
    <div v-if="played" class="tabular text-right text-sm font-semibold">
      <p>{{ game.homeGoals }}</p>
      <p>{{ game.guestGoals }}</p>
    </div>
    <UBadge v-if="result" :color="resultColor(result)" variant="soft" class="w-7 justify-center font-bold">{{ result }}</UBadge>
    <UIcon v-if="to" name="i-lucide-chevron-right" class="size-4 shrink-0 text-(--ui-text-dimmed)" />
  </component>
</template>
