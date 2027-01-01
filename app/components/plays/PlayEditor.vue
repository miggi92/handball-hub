<script setup lang="ts">
// Taktiktafel: Spielzug ansehen, abspielen und (Trainer:in) bearbeiten. Speichern übernimmt die Seite (update).
import { PlayAdvisor, PlayFormations, PlayNarrator, PlaySides, PlaySteps, type BallSpot, type CourtPoint, type PieceId, type PlayAction, type PlaySide, type PlayStep } from '#shared'
import type { PlayRecord } from '~/repositories/TrainerRepository'

const props = defineProps<{ play: PlayRecord; editable: boolean }>()
const emit = defineEmits<{ update: [play: PlayRecord] }>()
const toast = useToast()

// Angelegt ist eine Seite (base); die andere ist gespiegelt oder hat ausnahmsweise eine eigene Version (own)
const base = shallowRef<PlayStep[]>(props.play.steps)
const own = shallowRef(props.play.otherSteps)
const other = ref(false)
const steps = computed(() => PlaySides.view({ steps: base.value, otherSteps: own.value }, other.value))
const baseSide = computed(() => PlaySides.of(base.value))
const side = computed<PlaySide>(() => (other.value === (baseSide.value === 'links') ? 'rechts' : 'links'))
const name = ref(props.play.name ?? '')
// Bearbeiten geht beim letzten Schritt weiter, Ansehen beginnt vorn
const at = ref(props.editable ? steps.value.length - 1 : 0)
const selected = ref<PieceId | null>(null)
const past = shallowRef<{ base: PlayStep[]; own: PlayStep[] | null | undefined; other: boolean; at: number }[]>([])
const { playing, progress, slow, start, stop } = usePlayPlayer(() => steps.value.length, at)

const step = computed(() => steps.value[at.value]!)
const prev = computed(() => (at.value ? steps.value[at.value - 1]! : null))
/** Name auf der angezeigten Seite: „Jugo links“ heißt gespiegelt „Jugo rechts“ */
const shownName = computed({
  get: () => (other.value ? PlaySides.text(name.value) : name.value),
  set: (n: string) => {
    name.value = other.value ? PlaySides.text(n) : n
    save()
  },
})
const autoName = computed(() => PlayNarrator.name(steps.value, props.play.defense))
const autoNote = computed(() => PlayNarrator.auto(steps.value, at.value))
const caption = computed(() => PlayNarrator.step(steps.value, at.value) || 'Spieler antippen und auswählen, was passiert')

const actions = computed<PlayAction[]>(() => {
  if (!props.editable || playing.value || !selected.value) return []
  // Startaufstellung: nur festlegen, wer den Ball hat
  if (!at.value) return PlayFormations.isAttacker(selected.value) && step.value.b !== selected.value ? [{ key: 'pass', label: 'Hat den Ball', ball: selected.value }] : []
  return new PlayAdvisor(step.value, props.play.defense).actions(selected.value)
})
// Nummern wie auf dem Feld
const numbered = computed(() => {
  let n = 0
  return actions.value.map((a) => ({ ...a, n: a.pos ? ++n : null }))
})

function save() {
  emit('update', { ...props.play, name: name.value.trim() || null, steps: base.value, otherSteps: own.value })
}
function remember() {
  past.value = [...past.value.slice(-59), { base: base.value, own: own.value, other: other.value, at: at.value }]
}
function change(next: PlayStep[], to = at.value) {
  // ohne eigene Version gilt jede Änderung für beide Seiten, egal welche gerade zu sehen ist
  if (!other.value) base.value = next
  else if (own.value) own.value = next
  else base.value = PlaySides.mirror(next)
  at.value = to
  save()
}
function undo() {
  stop()
  const last = past.value.at(-1)
  if (!last) return
  past.value = past.value.slice(0, -1)
  selected.value = null
  base.value = last.base
  // null statt leer: eine schon gespeicherte eigene Version muss wieder weg
  own.value = last.own ?? (own.value ? null : last.own)
  other.value = last.other
  at.value = last.at
  save()
}
function blocked() {
  toast.add({ title: step.value.b === 'tor' ? 'Der Ball ist schon im Tor' : 'Mehr Schritte gehen nicht', color: 'warning' })
}

function run(a: PlayAction) {
  const id = selected.value ?? (typeof step.value.b === 'string' ? step.value.b : 'RM')
  const res = at.value ? PlaySteps.act(steps.value, at.value, id, a) : { steps: PlaySteps.ball(steps.value, 0, a.ball!), at: 0 }
  if (!res) return blocked()
  remember()
  // ausgewählt bleibt, wer gerade handelt; nach einem Wurf niemand
  if (a.ball === 'tor') selected.value = null
  change(res.steps, res.at)
}
function shoot() {
  if (at.value && step.value.b !== 'tor') run({ key: 'shot', label: 'Wurf', ball: 'tor' })
}
function move(id: PieceId, pos: CourtPoint) {
  selected.value = id
  change(PlaySteps.move(steps.value, at.value, id, pos))
}
function bend(id: PieceId, to: CourtPoint | null) {
  change(PlaySteps.bend(steps.value, at.value, id, to))
}
function dropBall(spot: BallSpot) {
  change(PlaySteps.ball(steps.value, at.value, spot))
}
function next() {
  stop()
  const added = PlaySteps.add(steps.value, at.value)
  if (!added) return blocked()
  remember()
  change(added, at.value + 1)
}
function removeStep() {
  stop()
  remember()
  const rest = PlaySteps.remove(steps.value, at.value)
  change(rest, Math.min(at.value, rest.length - 1))
}
function show(i: number) {
  stop()
  at.value = i
}
function showSide(s: PlaySide) {
  if (s === side.value) return
  stop()
  selected.value = null
  other.value = !other.value
  at.value = Math.min(at.value, steps.value.length - 1)
}
/** Eigene Version für die andere Seite anlegen bzw. wieder verwerfen */
function split() {
  stop()
  remember()
  own.value = PlaySides.mirror(base.value)
  if (!other.value) {
    other.value = true
    selected.value = null
  }
  save()
}
function join() {
  const text = other.value ? side.value : side.value === 'links' ? 'rechts' : 'links'
  if (!confirm(`Die eigene Version für ${text} verwerfen und wieder spiegeln?`)) return
  stop()
  remember()
  selected.value = null
  own.value = null
  at.value = Math.min(at.value, steps.value.length - 1)
  save()
}
function toggle() {
  selected.value = null
  if (playing.value) stop()
  else start()
}
const noteText = computed({
  get: () => step.value.n,
  set: (n: string) => change(PlaySteps.note(steps.value, at.value, n)),
})
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-start justify-between gap-3">
      <h1 class="min-w-0 text-lg font-semibold">{{ shownName.trim() || autoName }}</h1>
      <div class="flex shrink-0 gap-1" role="group" aria-label="Seite">
        <UButton v-for="s in (['links', 'rechts'] as const)" :key="s" color="neutral" :variant="side === s ? 'solid' : 'soft'" :aria-pressed="side === s" :data-side="s" @click="showSide(s)">{{ s === 'links' ? 'Links' : 'Rechts' }}</UButton>
      </div>
    </div>
    <div class="-mx-3 sm:mx-0 sm:overflow-hidden sm:rounded-2xl">
      <PlayCourt
        :step="step"
        :prev="prev"
        :progress="progress"
        :actions="actions"
        :selected="selected"
        :editable="editable && !playing"
        @select="(id) => (selected = id === selected ? null : id)"
        @action="run"
        @goal="shoot"
        @drag-start="remember"
        @move="move"
        @ball="dropBall"
        @bend="bend"
      />
      <p class="min-h-12 bg-[#143a6b] px-4 py-3 font-semibold text-white" aria-live="polite" data-caption>{{ caption }}</p>
    </div>

    <div v-if="numbered.length" class="flex flex-wrap gap-2" role="group" :aria-label="`Was macht ${selected}?`">
      <UButton v-for="a in numbered" :key="a.key" :color="a.pos ? 'neutral' : 'primary'" :variant="a.pos ? 'subtle' : 'solid'" size="lg" :data-action="a.key" @click="run(a)">
        <span v-if="a.n" class="tabular grid size-5 place-items-center rounded-full border border-current text-xs">{{ a.n }}</span>{{ a.label }}
      </UButton>
    </div>
    <p v-else-if="editable && !playing" class="text-sm text-(--ui-text-muted)">
      {{ at ? 'Spieler antippen: Du bekommst passende Aktionen und Positionen. Ziehen geht auch. Den Punkt auf einem Laufweg ziehen macht ihn rund.' : 'Startaufstellung: Spieler verschieben und antippen, wer den Ball hat. Dann weiter mit Schritt 1.' }}
    </p>

    <div class="flex flex-wrap gap-2" role="group" aria-label="Schritte">
      <UButton v-for="(_, i) in steps" :key="i" :color="i === at ? 'primary' : 'neutral'" :variant="i === at ? 'solid' : 'soft'" size="lg" class="min-w-11 justify-center" :aria-current="i === at ? 'step' : undefined" @click="show(i)">
        {{ i || 'Start' }}
      </UButton>
      <UButton v-if="editable" icon="i-lucide-plus" color="neutral" variant="outline" size="lg" class="min-w-11 justify-center" aria-label="Schritt hinzufügen" @click="next" />
    </div>

    <div class="flex gap-2">
      <UButton class="flex-1 justify-center" size="lg" :icon="playing ? 'i-lucide-square' : 'i-lucide-play'" :disabled="steps.length < 2" data-play @click="toggle">{{ playing ? 'Stopp' : 'Abspielen' }}</UButton>
      <UButton size="lg" color="neutral" :variant="slow ? 'solid' : 'soft'" :aria-pressed="slow" @click="slow = !slow">Langsam</UButton>
    </div>

    <template v-if="editable">
      <div class="flex gap-2">
        <UButton class="flex-1 justify-center" color="neutral" variant="soft" size="lg" icon="i-lucide-undo-2" :disabled="!past.length" @click="undo">Rückgängig</UButton>
        <UButton class="flex-1 justify-center" color="neutral" variant="soft" size="lg" icon="i-lucide-trash-2" :disabled="!at" @click="removeStep">Schritt löschen</UButton>
      </div>
      <SectionCard title="Links und rechts">
        <p class="text-sm text-(--ui-text-muted)">
          {{ own ? 'Beide Seiten haben eine eigene Version. Änderungen gelten nur für die Seite, die du gerade siehst.' : 'Die andere Seite ist automatisch gespiegelt. Änderungen gelten für beide Seiten.' }}
        </p>
        <UButton v-if="own" class="mt-3" color="neutral" variant="soft" icon="i-lucide-flip-horizontal-2" data-join @click="join">Wieder spiegeln</UButton>
        <UButton v-else class="mt-3" color="neutral" variant="soft" icon="i-lucide-split" data-split @click="split">{{ baseSide === 'links' ? 'Rechts' : 'Links' }} anders spielen</UButton>
      </SectionCard>
      <SectionCard title="Bezeichnungen" description="Entstehen automatisch. Eigener Text ersetzt sie, leer heißt wieder automatisch.">
        <div class="space-y-3">
          <UFormField label="Name des Spielzugs"><UInput v-model="shownName" :placeholder="autoName" maxlength="60" size="lg" class="w-full" /></UFormField>
          <UFormField :label="at ? `Ansage zu Schritt ${at}` : 'Ansage zum Start'"><UInput v-model="noteText" :placeholder="autoNote" maxlength="120" size="lg" class="w-full" /></UFormField>
        </div>
      </SectionCard>
    </template>
  </div>
</template>
