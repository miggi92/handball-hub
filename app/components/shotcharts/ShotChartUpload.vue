<script setup lang="ts">
// Neues Wurfbild: mit Foto (optional Würfe automatisch erkennen) oder zum Selbst-Eintragen ohne Foto.
import { ShotChartCatalog, type Game } from '#shared'

export interface ShotChartCreate {
  gameId: string | null
  takenOn: string | null
  notes: string | null
  /** Würfe aus dem Foto erkennen lassen */
  recognize: boolean
  /** Zeichen für Tor auf dem Bogen */
  goalMark: 'o' | 'x'
}

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  file: File | null
  opponent: string
  games: Game[]
  canRecognize: boolean
  save: (file: File | null, info: ShotChartCreate) => Promise<void>
}>()

const NONE = 'none'
const options = computed(() => ShotChartCatalog.gameOptions(props.games, props.opponent, today()))
const items = computed(() => [
  ...options.value.map((g) => ({ label: `${fmtDate(g.date)} · ${ShotChartCatalog.title(g)}`, value: g.id })),
  { label: 'Anderes Spiel / ohne Zuordnung', value: NONE },
])
const markItems = [
  { label: '○ Kreis = Tor, × = kein Tor', value: 'o' },
  { label: '× Kreuz = Tor, ○ = kein Tor', value: 'x' },
]
const gameId = ref<string>(NONE)
const takenOn = ref(today())
const notes = ref('')
const recognize = ref(true)
// Zeichen-Konvention merken (gleicher Bogen beim nächsten Mal)
const MARK_KEY = 'trainerbank-goal-mark'
const goalMark = ref<'o' | 'x'>(localStorage.getItem(MARK_KEY) === 'x' ? 'x' : 'o')
watch(goalMark, (v) => localStorage.setItem(MARK_KEY, v))
const preview = ref<string | null>(null)
const saving = ref(false)
const toast = useToast()

watch(
  () => [open.value, props.file] as const,
  ([o, f]) => {
    if (preview.value) URL.revokeObjectURL(preview.value)
    preview.value = o && f ? URL.createObjectURL(f) : null
    if (o) {
      // meist wurde gerade das letzte Spiel gescoutet
      gameId.value = options.value[0]?.id ?? NONE
      takenOn.value = today()
      notes.value = ''
      recognize.value = true
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value))

async function submit() {
  saving.value = true
  try {
    const game = gameId.value !== NONE ? gameId.value : null
    await props.save(props.file, {
      gameId: game,
      takenOn: game ? null : takenOn.value || null,
      notes: notes.value.trim() || null,
      recognize: !!props.file && props.canRecognize && recognize.value,
      goalMark: goalMark.value,
    })
    open.value = false
  } catch (e) {
    toast.add({ title: 'Speichern fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UDrawer v-model:open="open" :title="file ? 'Wurfbild-Foto hinzufügen' : 'Würfe selbst eintragen'" :description="opponent">
    <template #body>
      <form class="space-y-4 pb-4" @submit.prevent="submit">
        <img v-if="preview" :src="preview" alt="Vorschau" class="max-h-48 w-full rounded-xl bg-(--ui-bg-elevated) object-contain" />
        <UFormField label="Spiel" description="In welchem Spiel wurden die Würfe notiert?">
          <USelect v-model="gameId" :items="items" class="w-full" />
        </UFormField>
        <UFormField v-if="gameId === NONE" label="Datum">
          <UInput v-model="takenOn" type="date" class="w-full" />
        </UFormField>
        <template v-if="file && canRecognize">
          <USwitch v-model="recognize" label="Würfe automatisch erkennen" description="Die App liest Nummern, Wurfpositionen und Ziele aus dem Foto – danach kannst du alles prüfen und korrigieren." />
          <UFormField v-if="recognize" label="Zeichen auf eurem Bogen">
            <USelect v-model="goalMark" :items="markItems" class="w-full" />
          </UFormField>
        </template>
        <UFormField label="Notiz">
          <UTextarea v-model="notes" :rows="2" autoresize placeholder="z. B. Nr. 33 wirft fast alles aus dem Rückraum Mitte" class="w-full" />
        </UFormField>
        <UButton type="submit" block :loading="saving" :icon="file ? 'i-lucide-upload' : 'i-lucide-pencil'">
          {{ file ? 'Speichern' : 'Weiter zum Eintragen' }}
        </UButton>
      </form>
    </template>
  </UDrawer>
</template>
