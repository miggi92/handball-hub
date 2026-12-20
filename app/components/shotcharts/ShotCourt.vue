<script setup lang="ts">
// Wurfbild als Grafik: Tor (Vorderansicht) oben, Spielfeld darunter, Linie von Wurfposition zum Ziel.
// Interaktiv: Tippen ins Feld = Wurfposition, Tippen ins/ans Tor = Ziel.
import { ShotGeometry, type Point, type Shot } from '#shared'

const props = withDefaults(
  defineProps<{ shots: Shot[]; highlight?: string | null; interactive?: boolean; pending?: Point | null; label?: string }>(),
  { highlight: null, interactive: false, pending: null, label: 'Wurfbild' },
)
const emit = defineEmits<{ court: [p: Point]; goal: [g: { gx: number; gy: number }] }>()

const vb = COURT_SVG.viewBox
const g = COURT_SVG.goal
const path = (pts: Point[]) => pts.map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
const six = path(ShotGeometry.arc(6))
const nine = path(ShotGeometry.arc(9))

const drawn = computed(() =>
  props.shots.map((s) => {
    const from = s.sevenM ? ShotGeometry.SEVEN_M : { x: s.x, y: s.y }
    const to = s.gx != null && s.gy != null ? COURT_SVG.toGoal(s.gx, s.gy) : null
    const dim = props.highlight != null && s.nr !== props.highlight
    return { s, from, to, color: SHOT_COLORS[s.result], dim }
  }),
)
// hervorgehobene Würfe zuletzt zeichnen (oben)
const ordered = computed(() => [...drawn.value].sort((a, b) => Number(b.dim) - Number(a.dim)))

const svg = ref<SVGSVGElement | null>(null)
function tap(e: PointerEvent) {
  if (!props.interactive || !svg.value) return
  const m = svg.value.getScreenCTM()
  if (!m) return
  const pt = new DOMPoint(e.clientX, e.clientY).matrixTransform(m.inverse())
  if (pt.y < -0.25) {
    const t = COURT_SVG.fromGoal(pt.x, pt.y)
    emit('goal', ShotGeometry.clampGoal({ gx: t.gx, gy: Math.max(0, t.gy) }))
  } else {
    emit('court', ShotGeometry.clampCourt({ x: pt.x, y: pt.y }))
  }
}
</script>

<template>
  <svg
    ref="svg"
    :viewBox="`${vb.x} ${vb.y} ${vb.w} ${vb.h}`"
    class="w-full select-none"
    :class="interactive && 'cursor-crosshair touch-manipulation'"
    role="img"
    :aria-label="label"
    @pointerup="tap"
  >
    <!-- Bereich neben dem Tor (vorbei) -->
    <rect :x="g.left - 3" :y="g.top - 2" :width="g.right - g.left + 6" :height="g.bottom - g.top + 2" rx="0.4" class="fill-(--ui-bg-elevated)" />
    <!-- Tor in Vorderansicht mit 3×3-Feldern -->
    <rect :x="g.left" :y="g.top" :width="g.right - g.left" :height="g.bottom - g.top" class="fill-(--ui-bg) stroke-(--ui-text)" stroke-width="0.18" />
    <g class="stroke-(--ui-border-accented)" stroke-width="0.05" stroke-dasharray="0.2 0.2">
      <line v-for="i in 2" :key="`v${i}`" :x1="g.left + (i * (g.right - g.left)) / 3" :x2="g.left + (i * (g.right - g.left)) / 3" :y1="g.top" :y2="g.bottom" />
      <line v-for="i in 2" :key="`h${i}`" :x1="g.left" :x2="g.right" :y1="g.top + (i * (g.bottom - g.top)) / 3" :y2="g.top + (i * (g.bottom - g.top)) / 3" />
    </g>
    <!-- Spielfeld -->
    <g fill="none" class="stroke-(--ui-text-muted)" stroke-width="0.1">
      <path :d="`M-10 13 L-10 0 L10 0 L10 13`" />
      <path :d="six" stroke-width="0.12" />
      <path :d="nine" stroke-dasharray="0.4 0.3" />
      <line x1="-0.5" x2="0.5" y1="7" y2="7" />
      <line x1="-1.5" x2="1.5" y1="0" y2="0" class="stroke-(--ui-text)" stroke-width="0.3" />
    </g>
    <!-- Würfe -->
    <g v-for="d in ordered" :key="d.s.id" :opacity="d.dim ? 0.15 : 1">
      <line v-if="d.to" :x1="d.from.x" :y1="d.from.y" :x2="d.to.x" :y2="d.to.y" :stroke="d.color" stroke-width="0.09" stroke-linecap="round" />
      <circle :cx="d.from.x" :cy="d.from.y" r="0.22" :fill="d.color" />
      <template v-if="d.to">
        <circle v-if="d.s.result === 'unknown'" :cx="d.to.x" :cy="d.to.y" r="0.2" :fill="d.color" />
        <circle v-else-if="d.s.result === 'goal'" :cx="d.to.x" :cy="d.to.y" r="0.28" fill="none" :stroke="d.color" stroke-width="0.12" />
        <path v-else :d="`M${d.to.x - 0.22} ${d.to.y - 0.22} L${d.to.x + 0.22} ${d.to.y + 0.22} M${d.to.x - 0.22} ${d.to.y + 0.22} L${d.to.x + 0.22} ${d.to.y - 0.22}`" :stroke="d.color" stroke-width="0.12" />
      </template>
    </g>
    <circle v-if="pending" :cx="pending.x" :cy="pending.y" r="0.4" class="fill-(--ui-primary)" opacity="0.8" />
  </svg>
</template>
