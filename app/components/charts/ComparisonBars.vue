<script setup lang="ts">
// Kennzahlen zweier Mannschaften als Balkenpaare (eigene oben, Gegner unten). Werte stehen als Text daneben.
import { TeamComparison, type ComparisonMetric } from '#shared'

const props = defineProps<{ metrics: ComparisonMetric[]; ownLabel: string; oppLabel: string }>()
const active = ref<string | null>(null)

const rows = computed(() =>
  props.metrics
    .filter((m) => m.own != null || m.opp != null)
    .map((m) => {
      const max = m.unit === '%' ? 100 : Math.max(m.own ?? 0, m.opp ?? 0, 0.1)
      return { ...m, ownW: ((m.own ?? 0) / max) * 100, oppW: ((m.opp ?? 0) / max) * 100, leader: TeamComparison.leader(m) }
    }),
)
const fmt = (v: number | null, unit: string) => (v == null ? '–' : `${v.toLocaleString('de-DE')}${unit === '%' ? ' %' : ''}`)
</script>

<template>
  <div>
    <ChartLegend :items="[{ label: ownLabel, color: 'var(--viz-own)' }, { label: oppLabel, color: 'var(--viz-opp)' }]" class="mb-3" />
    <ul class="space-y-3">
      <li v-for="r in rows" :key="r.key">
        <button type="button" class="w-full text-left" :aria-expanded="active === r.key" @click="active = active === r.key ? null : r.key">
          <div class="mb-1 flex items-baseline justify-between gap-2 text-xs">
            <span class="font-medium">{{ r.label }}</span>
            <span v-if="r.leader === 'own'" class="text-(--ui-text-muted)">Vorteil {{ ownLabel }}</span>
            <span v-else-if="r.leader === 'opp'" class="text-(--ui-text-muted)">Vorteil {{ oppLabel }}</span>
            <span v-else-if="r.leader === 'even'" class="text-(--ui-text-muted)">gleich</span>
          </div>
          <div v-for="side in (['own', 'opp'] as const)" :key="side" class="flex items-center gap-2" :class="side === 'opp' ? 'mt-0.5' : ''">
            <div class="h-2.5 flex-1">
              <div
                class="h-full rounded-r"
                :style="{ width: `${Math.max(side === 'own' ? r.ownW : r.oppW, 1)}%`, background: side === 'own' ? 'var(--viz-own)' : 'var(--viz-opp)' }"
              />
            </div>
            <span class="tabular w-14 text-right text-xs" :class="r.leader === side ? 'font-semibold' : 'text-(--ui-text-muted)'">
              {{ fmt(side === 'own' ? r.own : r.opp, r.unit) }}
            </span>
          </div>
          <p v-if="active === r.key" class="mt-1 text-xs text-(--ui-text-muted)">
            {{ ownLabel }} {{ fmt(r.own, r.unit) }} · {{ oppLabel }} {{ fmt(r.opp, r.unit) }} ·
            {{ r.better === 'high' ? 'mehr ist besser' : 'weniger ist besser' }}{{ r.hint ? ` · ${r.hint}` : '' }}
          </p>
        </button>
      </li>
    </ul>
  </div>
</template>
