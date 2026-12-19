<script setup lang="ts">
// Spielverlauf als Tordifferenz über die Spielzeit (eine Linie; Fläche über 0 = eigene Führung).
import type { GameAnalysis, Side } from '#shared'

const props = defineProps<{ analysis: GameAnalysis; side: Side; ownLabel: string; oppLabel: string }>()

const W = 340
const H = 160
const PAD = { l: 26, r: 8, t: 10, b: 20 }
const other = computed<Side>(() => (props.side === 'home' ? 'guest' : 'home'))
const points = computed(() => props.analysis.timeline.map((p) => ({ t: p.t, d: p[props.side] - p[other.value], own: p[props.side], opp: p[other.value] })))
const end = computed(() => Math.max(3600, ...points.value.map((p) => p.t)))
const maxAbs = computed(() => Math.max(3, ...points.value.map((p) => Math.abs(p.d))))
const x = (t: number) => PAD.l + (t / end.value) * (W - PAD.l - PAD.r)
const y = (d: number) => PAD.t + ((maxAbs.value - d) / (2 * maxAbs.value)) * (H - PAD.t - PAD.b)

// Treppenlinie: Differenz bleibt bis zum nächsten Tor gleich
const stepPath = computed(() => {
  let path = `M${x(0)},${y(0)}`
  let prev = 0
  for (const p of points.value.slice(1)) {
    path += ` H${x(p.t)} V${y(p.d)}`
    prev = p.d
  }
  return path + ` H${x(end.value)}`
})
const areaPath = computed(() => `${stepPath.value} V${y(0)} H${x(0)} Z`)
const ticks = computed(() => {
  const m = maxAbs.value
  const step = m > 8 ? 5 : m > 4 ? 2 : 1
  const out: number[] = []
  for (let v = -Math.floor(m / step) * step; v <= m; v += step) out.push(v)
  return out
})
const timeouts = computed(() => [
  ...props.analysis[props.side].timeouts.map((t) => ({ t, own: true })),
  ...props.analysis[other.value].timeouts.map((t) => ({ t, own: false })),
])

// Hover/Touch: Fadenkreuz mit Spielstand zur gewählten Minute
const hover = ref<{ t: number; own: number; opp: number } | null>(null)
const svg = ref<SVGSVGElement>()
function onMove(e: PointerEvent) {
  const rect = svg.value!.getBoundingClientRect()
  const t = Math.max(0, Math.min(end.value, ((e.clientX - rect.left) / rect.width * W - PAD.l) / (W - PAD.l - PAD.r) * end.value))
  const last = [...points.value].reverse().find((p) => p.t <= t) ?? points.value[0]
  if (last) hover.value = { t, own: last.own, opp: last.opp }
}
</script>

<template>
  <div>
    <ChartLegend :items="[{ label: `Führung ${ownLabel}`, color: 'var(--viz-own)' }, { label: `Führung ${oppLabel}`, color: 'var(--viz-opp)' }]" class="mb-2" />
    <div class="relative">
      <svg ref="svg" :viewBox="`0 0 ${W} ${H}`" class="w-full touch-pan-y select-none" role="img" :aria-label="`Spielverlauf ${ownLabel} gegen ${oppLabel}`" @pointermove="onMove" @pointerdown="onMove" @pointerleave="(e: PointerEvent) => e.pointerType === 'mouse' && (hover = null)">
        <defs>
          <clipPath id="above"><rect :x="0" :y="0" :width="W" :height="y(0)" /></clipPath>
          <clipPath id="below"><rect :x="0" :y="y(0)" :width="W" :height="H" /></clipPath>
        </defs>
        <g class="text-[9px]" fill="currentColor" opacity="0.6">
          <template v-for="v in ticks" :key="v">
            <line :x1="PAD.l" :x2="W - PAD.r" :y1="y(v)" :y2="y(v)" stroke="var(--viz-grid)" :stroke-width="v === 0 ? 1.5 : 1" />
            <text :x="PAD.l - 4" :y="y(v) + 3" text-anchor="end">{{ v > 0 ? '+' + v : v }}</text>
          </template>
          <template v-for="m in [0, 10, 20, 30, 40, 50, 60]" :key="m">
            <text :x="x(m * 60)" :y="H - 6" text-anchor="middle">{{ m }}'</text>
          </template>
        </g>
        <line :x1="x(1800)" :x2="x(1800)" :y1="PAD.t" :y2="H - PAD.b" stroke="var(--viz-grid)" stroke-dasharray="3 3" />
        <path :d="areaPath" fill="var(--viz-own)" opacity="0.25" clip-path="url(#above)" />
        <path :d="areaPath" fill="var(--viz-opp)" opacity="0.25" clip-path="url(#below)" />
        <path :d="stepPath" fill="none" stroke="currentColor" stroke-width="2" stroke-linejoin="round" />
        <g v-for="(to, i) in timeouts" :key="i">
          <line :x1="x(to.t)" :x2="x(to.t)" :y1="PAD.t" :y2="H - PAD.b" :stroke="to.own ? 'var(--viz-own)' : 'var(--viz-opp)'" stroke-width="1.5" stroke-dasharray="2 2" />
          <text :x="x(to.t)" :y="PAD.t + 6" text-anchor="middle" class="text-[8px] font-bold" fill="currentColor">TO</text>
        </g>
        <line v-if="hover" :x1="x(hover.t)" :x2="x(hover.t)" :y1="PAD.t" :y2="H - PAD.b" stroke="currentColor" stroke-width="1" opacity="0.5" />
      </svg>
      <div v-if="hover" class="tabular pointer-events-none absolute top-0 rounded-md bg-(--ui-bg-inverted) px-2 py-1 text-xs text-(--ui-bg)" :style="{ left: `min(calc(${(x(hover.t) / W) * 100}% + 6px), calc(100% - 7rem))` }">
        {{ Math.floor(hover.t / 60) }}'. Minute · {{ hover.own }}:{{ hover.opp }}
      </div>
    </div>
    <p class="mt-1 text-xs text-(--ui-text-muted)">Gestrichelt: Halbzeit · TO = Auszeit</p>
  </div>
</template>
