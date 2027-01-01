<script setup lang="ts">
// Spielfeldhälfte für Spielzüge: Figuren, Laufwege, Pässe und vorgeschlagene Zielpositionen.
// Bedienung: Figur ziehen = Laufweg, Punkt auf dem Laufweg ziehen = Bogen, antippen = auswählen, Vorschlag antippen = ausführen, Tor antippen = Wurf.
import { PlayFormations, PlayPath, PlayReader, PlaySteps, ShotGeometry, type BallSpot, type CourtPoint, type PieceId, type PlayAction, type PlayStep } from '#shared'

const props = withDefaults(
  defineProps<{ step: PlayStep; prev?: PlayStep | null; progress?: number | null; actions?: PlayAction[]; selected?: PieceId | null; editable?: boolean }>(),
  { prev: null, progress: null, actions: () => [], selected: null, editable: false },
)
const emit = defineEmits<{
  select: [id: PieceId | null]
  action: [a: PlayAction]
  goal: []
  dragStart: []
  move: [id: PieceId, pos: CourtPoint]
  ball: [spot: BallSpot]
  bend: [id: PieceId, bend: CourtPoint | null]
}>()

const line = (r: number) => ShotGeometry.arc(r).map((p, i) => `${i ? 'L' : 'M'}${p.x} ${p.y}`).join(' ')
const six = line(6)
const nine = line(9)
const isOwn = (id: PieceId) => PlayFormations.isAttacker(id)
const radius = (id: PieceId) => (isOwn(id) ? 0.92 : 0.78)
const mix = (a: CourtPoint, b: CourtPoint, t: number): CourtPoint => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t]
const ballPos = (s: PlayStep): CourtPoint => (s.b === 'tor' ? [0, -0.45] : typeof s.b === 'string' ? [s.p[s.b]![0] + 0.8, s.p[s.b]![1] + 0.74] : s.b)

const drag = shallowRef<{ id: PieceId | 'ball' | 'tor'; curve?: boolean; pointer: number; x: number; y: number; offset: CourtPoint; on: boolean } | null>(null)
const freeBall = shallowRef<CourtPoint | null>(null)

/** Ort einer Figur, beim Abspielen unterwegs auf ihrem Laufweg */
function spot(id: PieceId): CourtPoint {
  const to = props.step.p[id]!
  return props.prev && props.progress != null ? new PlayPath(props.prev.p[id]!, to, props.step.c?.[id]).at(props.progress) : to
}

// Abwehr zuerst, Angriff darüber
const pieces = computed(() =>
  Object.keys(props.step.p)
    .sort((a, b) => Number(isOwn(a)) - Number(isOwn(b)))
    .map((id) => ({ id, own: isOwn(id), r: radius(id), pos: spot(id) })),
)
const ball = computed<CourtPoint>(() => {
  if (freeBall.value) return freeBall.value
  // wer mit Ball läuft, nimmt ihn auf seinem Bogen mit
  if (PlayFormations.isAttacker(props.step.b) && (!props.prev || props.prev.b === props.step.b)) {
    const [x, y] = spot(props.step.b)
    return [x + 0.8, y + 0.74]
  }
  return props.prev && props.progress != null ? mix(ballPos(props.prev), ballPos(props.step), props.progress) : ballPos(props.step)
})

const runs = computed(() => {
  const { prev, step } = props
  if (!prev) return []
  return Object.keys(step.p).flatMap((id) => {
    const a = prev.p[id]!
    const b = step.p[id]!
    const path = new PlayPath(a, b, step.c?.[id])
    return PlayReader.distance(a, b) > 0.15 ? [{ id, from: a, mid: path.at(0.5), long: PlayReader.distance(a, b) > 2.6, r: radius(id), color: isOwn(id) ? 'var(--color-bank-500)' : '#8cc6f2', arrow: path.arrow(radius(id) + 0.08) }] : []
  })
})
const pass = computed(() => {
  if (!props.prev) return null
  const changed = freeBall.value || JSON.stringify(props.prev.b) !== JSON.stringify(props.step.b)
  const shot = props.step.b === 'tor' && !freeBall.value
  return changed ? { shot, arrow: new PlayPath(ballPos(props.prev), freeBall.value ?? ballPos(props.step)).arrow(shot ? 0.1 : 0.5) } : null
})
const targets = computed(() => (props.editable && props.progress == null && !drag.value?.on ? props.actions.filter((a) => a.pos) : []))

// Griffe zum Biegen der Laufwege
const handles = computed(() => (props.editable && props.progress == null ? runs.value.filter((r) => r.long) : []))

// ---------- Bedienung
const svg = ref<SVGSVGElement | null>(null)
function point(e: PointerEvent): CourtPoint {
  const q = new DOMPoint(e.clientX, e.clientY).matrixTransform(svg.value!.getScreenCTM()!.inverse())
  return [q.x, q.y]
}

function down(e: PointerEvent) {
  if (!props.editable || drag.value || e.button) return
  const q = point(e)
  const near = (list: { id: string; pos: CourtPoint }[], max: number) =>
    list.map((x) => ({ id: x.id, d: PlayReader.distance(q, x.pos) })).filter((x) => x.d < max).sort((a, b) => a.d - b.d)[0]
  const piece = near(pieces.value.map((p) => ({ id: p.id, pos: p.pos })), 1.5)
  const target = near(targets.value.map((t) => ({ id: t.key, pos: t.pos! })), 1.3)
  if (target && (!piece || target.d < piece.d)) {
    emit('action', targets.value.find((t) => t.key === target.id)!)
    return
  }
  const toBall = PlayReader.distance(q, ball.value)
  const handle = near(handles.value.map((h) => ({ id: h.id, pos: h.mid })), 1.1)
  if (handle && handle.d < Math.min(piece?.d ?? 9, toBall)) {
    drag.value = { id: handle.id, curve: true, pointer: e.pointerId, x: e.clientX, y: e.clientY, offset: [0, 0], on: false }
    svg.value!.setPointerCapture(e.pointerId)
    return
  }
  const id = toBall < Math.min(0.62, piece?.d ?? 1.3) ? 'ball' : q[1] < 0.35 && Math.abs(q[0]) < 2.4 ? 'tor' : piece?.id
  if (!id) return emit('select', null)
  const at = id === 'ball' ? ball.value : id === 'tor' ? q : props.step.p[id]!
  drag.value = { id, pointer: e.pointerId, x: e.clientX, y: e.clientY, offset: [at[0] - q[0], at[1] - q[1]], on: false }
  svg.value!.setPointerCapture(e.pointerId)
}

function moveTo(e: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== e.pointerId || d.id === 'tor') return
  if (!d.on) {
    if (Math.hypot(e.clientX - d.x, e.clientY - d.y) < 7) return
    drag.value = { ...d, on: true }
    emit('dragStart')
  }
  const q = point(e)
  const to: CourtPoint = [q[0] + d.offset[0], q[1] + d.offset[1]]
  if (d.curve) emit('bend', d.id, PlayPath.bendThrough(props.prev!.p[d.id]!, props.step.p[d.id]!, PlaySteps.clamp(to)))
  else if (d.id === 'ball') freeBall.value = [Math.min(10, Math.max(-10, to[0])), Math.min(PlaySteps.DEPTH, Math.max(-0.8, to[1]))]
  else emit('move', d.id, to)
}

function up(e: PointerEvent) {
  const d = drag.value
  if (!d || d.pointer !== e.pointerId) return
  drag.value = null
  const dropped = freeBall.value
  freeBall.value = null
  if (d.on) {
    if (dropped) emit('ball', catcher(dropped))
  } else if (e.type === 'pointerup') {
    if (d.id === 'tor') emit('goal')
    else emit('select', d.id === 'ball' ? (typeof props.step.b === 'string' && props.step.b !== 'tor' ? props.step.b : null) : d.id)
  }
}

/** Losgelassener Ball: ins Tor, zum nächsten Angreifer oder frei liegen lassen */
function catcher(q: CourtPoint): BallSpot {
  if (q[1] < 0.5 && Math.abs(q[0]) < 2.4) return 'tor'
  const near = PlayFormations.ATTACKERS.map((id) => ({ id, d: PlayReader.distance(q, props.step.p[id]!) })).sort((a, b) => a.d - b.d)[0]!
  return near.d < 1.6 ? near.id : PlaySteps.clamp(q)
}

const label = (id: PieceId) => (id === 'TW' ? 'Torwart' : id.startsWith('D') ? `Abwehr ${id.slice(1)}` : id)
function key(e: KeyboardEvent, id: PieceId) {
  const d = ({ ArrowLeft: [-0.5, 0], ArrowRight: [0.5, 0], ArrowUp: [0, -0.5], ArrowDown: [0, 0.5] } as Record<string, CourtPoint>)[e.key]
  if (!props.editable) return
  if (d) {
    e.preventDefault()
    emit('dragStart')
    emit('move', id, [props.step.p[id]![0] + d[0], props.step.p[id]![1] + d[1]])
  } else if (e.key === 'Enter' || e.key === ' ') {
    e.preventDefault()
    emit('select', id)
  }
}
</script>

<template>
  <svg
    ref="svg"
    :viewBox="`-10.7 -1.5 21.4 ${PlaySteps.DEPTH + 2.6}`"
    class="block max-h-[62vh] w-full select-none bg-(--color-court)"
    :class="editable && 'touch-none'"
    role="group"
    aria-label="Spielfeldhälfte, Tor oben"
    @pointerdown="down"
    @pointermove="moveTo"
    @pointerup="up"
    @pointercancel="up"
  >
    <path :d="six" fill="#143a6b" stroke="var(--color-court-line)" stroke-width="0.12" />
    <g fill="none" stroke="var(--color-court-line)" stroke-width="0.12">
      <path :d="nine" stroke-dasharray="0.45 0.35" />
      <path :d="`M-10 ${PlaySteps.DEPTH + 1.1}V0H10V${PlaySteps.DEPTH + 1.1}`" />
      <path d="M-0.5 7H0.5M-0.15 4H0.15" />
    </g>
    <path d="M-1.5 0V-1H1.5V0" fill="none" stroke="#fff" stroke-width="0.2" />

    <g fill="none" stroke-linecap="round" stroke-linejoin="round">
      <g v-for="r in runs" :key="r.id" :stroke="r.color">
        <circle :cx="r.from[0]" :cy="r.from[1]" :r="r.r" stroke-width="0.08" opacity="0.6" />
        <template v-if="r.arrow"><path :d="r.arrow.line" stroke-width="0.18" /><path :d="r.arrow.head" stroke-width="0.18" /></template>
      </g>
      <g v-if="pass?.arrow" stroke="#fff" :stroke-width="pass.shot ? 0.26 : 0.15">
        <path :d="pass.arrow.line" :stroke-dasharray="pass.shot ? undefined : '0.4 0.35'" /><path :d="pass.arrow.head" />
      </g>
    </g>

    <g
      v-for="p in pieces"
      :key="p.id"
      :data-piece="p.id"
      :transform="`translate(${p.pos[0]} ${p.pos[1]})`"
      :tabindex="editable ? 0 : undefined"
      :role="editable ? 'button' : undefined"
      :aria-label="label(p.id)"
      class="outline-none focus-visible:[&>circle]:stroke-white"
      :class="editable && 'cursor-grab'"
      @keydown="key($event, p.id)"
    >
      <circle v-if="selected === p.id" :r="p.r + 0.28" fill="none" stroke="#fff" stroke-width="0.16" />
      <circle :r="p.r" :fill="p.own ? 'var(--color-bank-500)' : p.id === 'TW' ? 'var(--color-court)' : '#8cc6f2'" :stroke="p.id === 'TW' ? '#8cc6f2' : 'var(--color-court)'" stroke-width="0.12" />
      <text v-if="p.own || p.id === 'TW'" y="0.26" text-anchor="middle" class="pointer-events-none text-[0.72px] font-bold" :fill="p.own ? '#1b0e00' : '#fff'">{{ p.id }}</text>
    </g>
    <circle :cx="ball[0]" :cy="ball[1]" r="0.44" fill="#fff" stroke="var(--color-court)" stroke-width="0.12" class="pointer-events-none" />

    <circle v-for="h in handles" :key="h.id" :data-bend="h.id" :cx="h.mid[0]" :cy="h.mid[1]" r="0.3" :fill="h.color" stroke="#fff" stroke-width="0.12" class="cursor-grab" />

    <!-- vorgeschlagene Zielpositionen -->
    <g v-for="(t, i) in targets" :key="t.key" :data-target="t.key" :transform="`translate(${t.pos![0]} ${t.pos![1]})`" class="cursor-pointer">
      <circle r="0.8" fill="#fff" fill-opacity="0.18" stroke="#fff" stroke-width="0.12" stroke-dasharray="0.3 0.22" />
      <text y="0.26" text-anchor="middle" class="text-[0.75px] font-bold" fill="#fff">{{ i + 1 }}</text>
    </g>
  </svg>
</template>
