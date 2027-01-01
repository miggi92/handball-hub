<script setup lang="ts">
// Taktiktafel: Spielzug ansehen, abspielen und (Trainer:in) bearbeiten. Speichern übernimmt die Seite (update).
import { PlayAdvisor, PlayFormations, PlayNarrator, PlaySteps, type BallSpot, type CourtPoint, type PieceId, type PlayAction, type PlayStep } from '#shared'
import type { PlayRecord } from '~/repositories/TrainerRepository'

const props = defineProps<{ play: PlayRecord; editable: boolean }>()
const emit = defineEmits<{ update: [play: PlayRecord] }>()
const toast = useToast()

const steps = shallowRef<PlayStep[]>(props.play.steps)
const name = ref(props.play.name ?? '')
// Bearbeiten geht beim letzten Schritt weiter, Ansehen beginnt vorn
const at = ref(props.editable ? steps.value.length - 1 : 0)
const selected = ref<PieceId | null>(null)
const past = shallowRef<{ steps: PlayStep[]; at: number }[]>([])
const { playing, progress, slow, start, stop } = usePlayPlayer(() => steps.value.length, at)

const step = computed(() => steps.value[at.value]!)
const prev = computed(() => (at.value ? steps.value[at.value - 1]! : null))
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
  emit('update', { ...props.play, name: name.value.trim() || null, steps: steps.value })
}
function remember() {
  past.value = [...past.value.slice(-59), { steps: steps.value, at: at.value }]
}
function change(next: PlayStep[], to = at.value) {
  steps.value = next
  at.value = to
  save()
}
function undo() {
  stop()
  const last = past.value.at(-1)
  if (!last) return
  past.value = past.value.slice(0, -1)
  selected.value = null
  change(last.steps, last.at)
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
      <SectionCard title="Bezeichnungen" description="Entstehen automatisch. Eigener Text ersetzt sie, leer heißt wieder automatisch.">
        <div class="space-y-3">
          <UFormField label="Name des Spielzugs"><UInput v-model="name" :placeholder="autoName" maxlength="60" size="lg" class="w-full" @update:model-value="save" /></UFormField>
          <UFormField :label="at ? `Ansage zu Schritt ${at}` : 'Ansage zum Start'"><UInput v-model="noteText" :placeholder="autoNote" maxlength="120" size="lg" class="w-full" /></UFormField>
        </div>
      </SectionCard>
    </template>
  </div>
</template>
