<script setup lang="ts">
// Würfe eintragen/korrigieren: Nummer und Ergebnis wählen, Wurfposition im Feld antippen, dann Ziel im Tor.
import { SHOT_RESULTS, SHOT_ZONES, ShotGeometry, type Point, type Shot, type ShotResult } from '#shared'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  title: string
  description?: string
  /** Startwerte (gespeicherte oder frisch erkannte Würfe) */
  initial: Shot[]
  roster: Map<string, string>
  save: (shots: Shot[]) => Promise<void>
}>()

const shots = ref<Shot[]>([])
const nr = ref<string | null>(null)
const result = ref<ShotResult>('goal')
const sevenM = ref(false)
const pending = ref<Point | null>(null)
const newNr = ref('')
const saving = ref(false)
const toast = useToast()

watch(
  open,
  (o) => {
    if (!o) return
    shots.value = props.initial.map((s) => ({ ...s }))
    nr.value = shots.value[0]?.nr ?? null
    result.value = 'goal'
    sevenM.value = false
    pending.value = null
    newNr.value = ''
  },
  { immediate: true },
)

const numbers = computed(() => {
  const set = new Set([...props.roster.keys(), ...shots.value.map((s) => s.nr)])
  if (nr.value) set.add(nr.value)
  return [...set].sort((a, b) => Number(a) - Number(b))
})
const count = (n: string) => shots.value.filter((s) => s.nr === n).length
const mine = computed(() => shots.value.filter((s) => s.nr === nr.value))
const results = Object.entries(SHOT_RESULTS) as [ShotResult, string][]
const openCount = computed(() => shots.value.filter((s) => s.result === 'unknown').length)
// Antippen in der Liste: offen -> Tor -> Gehalten -> Vorbei -> Geblockt -> Tor …
const cycleOrder: ShotResult[] = ['goal', 'saved', 'miss', 'blocked']

const step = computed(() => {
  if (!nr.value) return 'Rückennummer wählen'
  if (sevenM.value) return '7m: Ziel im Tor antippen'
  return pending.value ? 'Jetzt das Ziel im Tor antippen (oder „Ohne Ziel")' : 'Wurfposition im Feld antippen'
})

function addNr() {
  const n = newNr.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!n) return
  nr.value = n
  newNr.value = ''
}

function push(target: { gx: number | null; gy: number | null }) {
  if (!nr.value) return
  const from = sevenM.value ? ShotGeometry.SEVEN_M : pending.value
  if (!from) return
  shots.value.push({ id: crypto.randomUUID(), nr: nr.value, x: from.x, y: from.y, ...target, result: result.value, sevenM: sevenM.value })
  pending.value = null
}

function onCourt(p: Point) {
  if (!nr.value) return toast.add({ title: 'Erst die Rückennummer wählen', color: 'warning' })
  if (sevenM.value) return
  pending.value = p
}
function onGoal(t: { gx: number; gy: number }) {
  if (!nr.value) return toast.add({ title: 'Erst die Rückennummer wählen', color: 'warning' })
  if (!sevenM.value && !pending.value) return toast.add({ title: 'Erst die Wurfposition im Feld antippen', color: 'warning' })
  push(t)
}

function undo() {
  const i = shots.value.map((s) => s.nr).lastIndexOf(nr.value ?? '')
  if (i >= 0) shots.value.splice(i, 1)
}
const removeShot = (id: string) => (shots.value = shots.value.filter((s) => s.id !== id))
function cycle(s: Shot) {
  s.result = cycleOrder[(cycleOrder.indexOf(s.result) + 1) % cycleOrder.length]!
}
const describe = (s: Shot) => {
  const corner = ShotGeometry.goalZone(s)
  return `${SHOT_ZONES[ShotGeometry.zone(s)]}${corner ? ` → ${corner.replace('-', ' ')}` : ''}`
}

async function submit() {
  saving.value = true
  try {
    await props.save(shots.value)
    toast.add({ title: `${shots.value.length} Würfe gespeichert`, color: 'success', icon: 'i-lucide-check' })
    open.value = false
  } catch (e) {
    toast.add({ title: 'Speichern fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UModal v-model:open="open" fullscreen :title="title" :description="description">
    <template #body>
      <div class="mx-auto max-w-lg space-y-3">
        <!-- Rückennummer -->
        <div class="flex gap-1.5 overflow-x-auto pb-1">
          <UButton
            v-for="n in numbers"
            :key="n"
            size="sm"
            :variant="n === nr ? 'solid' : 'outline'"
            :color="n === nr ? 'primary' : 'neutral'"
            class="shrink-0"
            @click="(nr = n), (pending = null)"
          >
            #{{ n }}<span v-if="count(n)" class="text-xs opacity-70">·{{ count(n) }}</span>
          </UButton>
          <form class="flex shrink-0 gap-1" @submit.prevent="addNr">
            <UInput v-model="newNr" size="sm" inputmode="numeric" placeholder="Nr." class="w-16" />
            <UButton size="sm" variant="soft" icon="i-lucide-plus" type="submit" aria-label="Nummer hinzufügen" />
          </form>
        </div>
        <p v-if="nr" class="-mt-1 text-sm font-medium">#{{ nr }} {{ roster.get(nr) ?? '' }}</p>

        <!-- Ergebnis + 7m -->
        <div class="flex flex-wrap items-center gap-1.5">
          <UButton
            v-for="[k, label] in results"
            :key="k"
            size="sm"
            :variant="result === k ? 'solid' : 'outline'"
            color="neutral"
            :style="result === k ? { background: SHOT_COLORS[k], color: '#fff' } : {}"
            @click="result = k"
          >
            {{ label }}
          </UButton>
          <USwitch v-model="sevenM" label="7m" class="ml-auto" @update:model-value="pending = null" />
        </div>

        <UAlert
          v-if="openCount"
          color="info"
          variant="soft"
          icon="i-lucide-circle-help"
          :title="`${openCount} Würfe ohne Ergebnis`"
          description="Der Bogen unterscheidet nicht zwischen Tor und Fehlwurf. Tippe in der Liste auf „Offen“, um das Ergebnis zu setzen."
        />
        <p class="text-xs text-(--ui-text-muted)"><UIcon name="i-lucide-pointer" class="size-3 align-[-1px]" /> {{ step }}</p>
        <div class="rounded-xl ring ring-(--ui-border)">
          <ShotCourt :shots="shots" :highlight="nr" :pending="pending" interactive label="Wurfbild bearbeiten" @court="onCourt" @goal="onGoal" />
        </div>
        <div class="flex gap-2">
          <UButton size="sm" variant="soft" color="neutral" icon="i-lucide-undo-2" :disabled="!mine.length" @click="undo">Rückgängig</UButton>
          <UButton v-if="pending" size="sm" variant="soft" color="neutral" @click="push({ gx: null, gy: null })">Ohne Ziel</UButton>
        </div>
        <ShotLegend />

        <!-- Würfe der gewählten Nummer -->
        <ul v-if="mine.length" class="divide-y divide-(--ui-border) text-sm">
          <li v-for="s in mine" :key="s.id" class="flex items-center gap-2 py-1.5">
            <button type="button" class="rounded-md px-1.5 py-0.5 text-xs font-medium text-white" :style="{ background: SHOT_COLORS[s.result] }" @click="cycle(s)">
              {{ SHOT_RESULTS[s.result] }}
            </button>
            <span class="min-w-0 flex-1 truncate">{{ describe(s) }}</span>
            <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-x" aria-label="Wurf löschen" @click="removeShot(s.id)" />
          </li>
        </ul>
        <p v-if="mine.length" class="text-xs text-(--ui-text-muted)">Tipp: Ergebnis antippen, um es zu ändern.</p>
      </div>
    </template>
    <template #footer>
      <div class="mx-auto flex w-full max-w-lg gap-2">
        <UButton class="flex-1" block :loading="saving" icon="i-lucide-save" @click="submit">Speichern ({{ shots.length }})</UButton>
        <UButton color="neutral" variant="ghost" @click="open = false">Abbrechen</UButton>
      </div>
    </template>
  </UModal>
</template>
