<script setup lang="ts">
// Punkteverlauf zweier Mannschaften über ihre Spiele (Linien, Namen am Linienende, Fadenkreuz beim Antippen).
import type { PointsStep } from '#shared'

const props = defineProps<{ own: PointsStep[]; opp: PointsStep[]; ownLabel: string; oppLabel: string }>()

const box = ref<HTMLElement | null>(null)
const width = ref(320)
const H = 180
const pad = { l: 26, r: 12, t: 12, b: 22 }
let observer: ResizeObserver | null = null
onMounted(() => {
  observer = new ResizeObserver(([e]) => (width.value = Math.max(240, Math.round(e!.contentRect.width))))
  if (box.value) observer.observe(box.value)
})
onBeforeUnmount(() => observer?.disconnect())

const n = computed(() => Math.max(props.own.length, props.opp.length, 1))
const maxPts = computed(() => Math.max(2, ...props.own.map((s) => s.points), ...props.opp.map((s) => s.points)))
const x = (i: number) => pad.l + (n.value <= 1 ? 0 : (i / (n.value - 1)) * (width.value - pad.l - pad.r))
const y = (p: number) => H - pad.b - (p / maxPts.value) * (H - pad.t - pad.b)
const path = (s: PointsStep[]) => s.map((p, i) => `${i ? 'L' : 'M'}${x(i).toFixed(1)},${y(p.points).toFixed(1)}`).join(' ')
const yTicks = computed(() => {
  const step = maxPts.value > 20 ? 10 : maxPts.value > 8 ? 4 : 2
  return Array.from({ length: Math.floor(maxPts.value / step) + 1 }, (_, i) => i * step)
})

const active = ref<number | null>(null)
function pick(ev: PointerEvent) {
  const rect = (ev.currentTarget as SVGElement).getBoundingClientRect()
  const rel = (ev.clientX - rect.left - pad.l) / (rect.width - pad.l - pad.r)
  active.value = Math.min(n.value - 1, Math.max(0, Math.round(rel * (n.value - 1))))
}
const tip = computed(() => (active.value == null ? null : { own: props.own[active.value], opp: props.opp[active.value] }))
const result = (s?: PointsStep) => (s ? `${s.points} P. · ${s.result} ${s.score} vs. ${s.opponent}` : 'kein Spiel')
</script>

<template>
  <div ref="box">
    <ChartLegend :items="[{ label: ownLabel, color: 'var(--viz-own)' }, { label: oppLabel, color: 'var(--viz-opp)' }]" class="mb-2" />
    <svg :width="width" :height="H" class="block touch-pan-y select-none" role="img" :aria-label="`Punkteverlauf ${ownLabel} und ${oppLabel}`" @pointermove="pick" @pointerdown="pick" @pointerleave="(e: PointerEvent) => e.pointerType === 'mouse' && (active = null)">
      <g class="text-[10px]" fill="currentColor">
        <template v-for="t in yTicks" :key="t">
          <line :x1="pad.l" :x2="width - pad.r" :y1="y(t)" :y2="y(t)" stroke="var(--viz-grid)" stroke-width="1" />
          <text :x="pad.l - 6" :y="y(t) + 3" text-anchor="end" class="fill-(--ui-text-muted)">{{ t }}</text>
        </template>
        <text :x="pad.l" :y="H - 6" class="fill-(--ui-text-muted)">Spiel 1</text>
        <text :x="width - pad.r" :y="H - 6" text-anchor="end" class="fill-(--ui-text-muted)">Spiel {{ n }}</text>
      </g>
      <line v-if="active != null" :x1="x(active)" :x2="x(active)" :y1="pad.t" :y2="H - pad.b" stroke="currentColor" class="text-(--ui-text-dimmed)" stroke-width="1" />
      <path :d="path(opp)" fill="none" stroke="var(--viz-opp)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <path :d="path(own)" fill="none" stroke="var(--viz-own)" stroke-width="2" stroke-linejoin="round" stroke-linecap="round" />
      <template v-if="active != null">
        <circle v-if="opp[active]" :cx="x(active)" :cy="y(opp[active]!.points)" r="4" fill="var(--viz-opp)" stroke="var(--ui-bg)" stroke-width="2" />
        <circle v-if="own[active]" :cx="x(active)" :cy="y(own[active]!.points)" r="4" fill="var(--viz-own)" stroke="var(--ui-bg)" stroke-width="2" />
      </template>
    </svg>
    <div class="mt-1 min-h-10 text-xs">
      <template v-if="tip">
        <p class="font-medium">Nach Spiel {{ active! + 1 }}</p>
        <p class="text-(--ui-text-muted)"><span class="mr-1 inline-block size-2 rounded-sm bg-(--viz-own)" />{{ ownLabel }}: {{ result(tip.own) }}</p>
        <p class="text-(--ui-text-muted)"><span class="mr-1 inline-block size-2 rounded-sm bg-(--viz-opp)" />{{ oppLabel }}: {{ result(tip.opp) }}</p>
      </template>
      <p v-else class="text-(--ui-text-muted)">
        Antippen oder darüberfahren für Details · aktuell {{ ownLabel }} {{ own.at(-1)?.points ?? 0 }} P., {{ oppLabel }} {{ opp.at(-1)?.points ?? 0 }} P.
      </p>
    </div>
  </div>
</template>
