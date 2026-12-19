<script setup lang="ts">
// Tore nach Position (eine Reihe, horizontale Balken mit Wert)
import type { PositionStat } from '#shared'

const props = defineProps<{ stats: PositionStat[] }>()
const total = computed(() => props.stats.reduce((a, s) => a + s.goals, 0))
const max = computed(() => Math.max(1, ...props.stats.map((s) => s.goals)))
</script>

<template>
  <ul class="space-y-2">
    <li v-for="s in stats" :key="s.position" class="text-sm">
      <div class="flex justify-between gap-2">
        <span :class="s.position === 'unbekannt' && 'text-(--ui-text-muted)'">{{ s.label }}</span>
        <span class="tabular text-(--ui-text-muted)">
          <span class="font-semibold text-(--ui-text)">{{ s.goals }}</span>
          · {{ total ? Math.round((s.goals / total) * 100) : 0 }} %<template v-if="s.sevenMGoals"> · {{ s.sevenMGoals }}× 7m</template>
        </span>
      </div>
      <div class="mt-1 h-2 rounded-full bg-(--ui-bg-elevated)">
        <div class="h-2 rounded-full" :style="{ width: `${(s.goals / max) * 100}%`, background: s.position === 'unbekannt' ? 'var(--ui-border-accented)' : 'var(--viz-own)' }" />
      </div>
    </li>
  </ul>
</template>
