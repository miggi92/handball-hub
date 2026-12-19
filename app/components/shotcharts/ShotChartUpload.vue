<script setup lang="ts">
// Formular nach Fotoauswahl: Vorschau, Spiel zuordnen, Notiz
import { ShotChartCatalog, type Game } from '#shared'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  file: File | null
  opponent: string
  games: Game[]
  save: (file: File, info: { gameId: string | null; takenOn: string | null; notes: string | null }) => Promise<void>
}>()

const NONE = 'none'
const options = computed(() => ShotChartCatalog.gameOptions(props.games, props.opponent, today()))
const items = computed(() => [
  ...options.value.map((g) => ({ label: `${fmtDate(g.date)} · ${ShotChartCatalog.title(g)}`, value: g.id })),
  { label: 'Anderes Spiel / ohne Zuordnung', value: NONE },
])
const gameId = ref<string>(NONE)
const takenOn = ref(today())
const notes = ref('')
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
    }
  },
  { immediate: true },
)
onBeforeUnmount(() => preview.value && URL.revokeObjectURL(preview.value))

async function submit() {
  if (!props.file) return
  saving.value = true
  try {
    const game = gameId.value !== NONE ? gameId.value : null
    await props.save(props.file, { gameId: game, takenOn: game ? null : takenOn.value || null, notes: notes.value.trim() || null })
    toast.add({ title: 'Wurfbild gespeichert', color: 'success', icon: 'i-lucide-check' })
    open.value = false
  } catch (e) {
    toast.add({ title: 'Hochladen fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UDrawer v-model:open="open" title="Wurfbild hinzufügen" :description="opponent">
    <template #body>
      <form class="space-y-4 pb-4" @submit.prevent="submit">
        <img v-if="preview" :src="preview" alt="Vorschau" class="max-h-56 w-full rounded-xl bg-(--ui-bg-elevated) object-contain" />
        <UFormField label="Spiel" description="In welchem Spiel wurden die Würfe notiert?">
          <USelect v-model="gameId" :items="items" class="w-full" />
        </UFormField>
        <UFormField v-if="gameId === NONE" label="Datum">
          <UInput v-model="takenOn" type="date" class="w-full" />
        </UFormField>
        <UFormField label="Notiz">
          <UTextarea v-model="notes" :rows="2" autoresize placeholder="z. B. Nr. 33 wirft fast alles aus dem Rückraum Mitte" class="w-full" />
        </UFormField>
        <UButton type="submit" block :loading="saving" icon="i-lucide-upload">Speichern</UButton>
      </form>
    </template>
  </UDrawer>
</template>
