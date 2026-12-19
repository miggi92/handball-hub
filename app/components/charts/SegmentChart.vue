<script setup lang="ts">
// Tore je 10-Minuten-Abschnitt: erzielt vs. kassiert (gruppierte Balken)
import { SEGMENT_LABELS } from '#shared'

const props = withDefaults(defineProps<{ goalsFor: number[]; goalsAgainst: number[]; games?: number; forLabel?: string; againstLabel?: string }>(), {
  games: 1,
  forLabel: 'Erzielt',
  againstLabel: 'Kassiert',
})
const val = (n: number) => Math.round((n / Math.max(1, props.games)) * 10) / 10
const rows = computed(() => SEGMENT_LABELS.map((label, i) => ({ label, f: val(props.goalsFor[i] ?? 0), a: val(props.goalsAgainst[i] ?? 0) })))
const max = computed(() => Math.max(1, ...rows.value.flatMap((r) => [r.f, r.a])))
const active = ref<number | null>(null)
</script>

<template>
  <div>
    <ChartLegend :items="[{ label: forLabel, color: 'var(--viz-own)' }, { label: againstLabel, color: 'var(--viz-opp)' }]" class="mb-3" />
    <div class="flex h-36 items-end gap-2" role="img" :aria-label="`Tore je 10 Minuten${games > 1 ? ' im Schnitt pro Spiel' : ''}`">
      <button
        v-for="(r, i) in rows"
        :key="r.label"
        type="button"
        class="relative flex h-full flex-1 flex-col justify-end"
        @pointerenter="(e: PointerEvent) => e.pointerType === 'mouse' && (active = i)"
        @pointerleave="(e: PointerEvent) => e.pointerType === 'mouse' && (active = null)"
        @click="active = active === i ? null : i"
      >
        <div class="flex h-full items-end justify-center gap-0.5">
          <div class="w-1/2 max-w-4 rounded-t" :style="{ height: `${(r.f / max) * 100}%`, background: 'var(--viz-own)' }" />
          <div class="w-1/2 max-w-4 rounded-t" :style="{ height: `${(r.a / max) * 100}%`, background: 'var(--viz-opp)' }" />
        </div>
        <span v-if="active === i" class="tabular absolute -top-7 left-1/2 z-10 -translate-x-1/2 rounded-md bg-(--ui-bg-inverted) px-1.5 py-0.5 text-xs whitespace-nowrap text-(--ui-bg)">
          {{ r.f.toLocaleString('de-DE') }} : {{ r.a.toLocaleString('de-DE') }}
        </span>
      </button>
    </div>
    <div class="mt-1 flex gap-2 text-center text-[10px] text-(--ui-text-muted)">
      <span v-for="r in rows" :key="r.label" class="flex-1">{{ r.label }}</span>
    </div>
    <p v-if="games > 1" class="mt-1 text-xs text-(--ui-text-muted)">Durchschnitt pro Spiel ({{ games }} Spiele mit Bericht)</p>
  </div>
</template>
