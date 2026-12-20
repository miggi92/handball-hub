<script setup lang="ts">
// Wurfbilder zu einem Gegner: Fotos und/oder selbst eingetragene Würfe, Auswertung über alle Wurfbilder
import { ShotChartCatalog, ShotStats, type Game, type SeasonPlayer, type Shot } from '#shared'
import type { ShotChartRecord } from '~/repositories/TrainerRepository'
import type { ShotChartCreate } from './ShotChartUpload.vue'

const props = defineProps<{ teamId: string; opponent: string; games: Game[]; players: SeasonPlayer[] }>()
const { charts, urls, allShots, status, canRecognize, add, update, remove, recognize } = useShotCharts(() => props.teamId, () => props.opponent)
// Wurfbilder zeigen nur die Würfe des Gegners; eigene Würfe (Live-Erfassung) bleiben beim Speichern erhalten
const oppCharts = computed(() => charts.value.map((c) => ({ ...c, shots: ShotStats.side(c.shots, 'opp') })))
const entries = computed(() => ShotChartCatalog.entries(oppCharts.value, props.games))
const roster = computed(() => ShotStats.roster(props.players))
const toast = useToast()
// eigene Wurfbilder darf jede:r bearbeiten, fremde nur Trainer:in und Co-Trainer:innen
const { access, me } = useTeamAccess(() => props.teamId)
const canEdit = (c: ShotChartRecord | null | undefined) => !!c && access.value.editShotChart(c.ownerId, me.value)

// --- Neues Wurfbild (Foto oder selbst eintragen)
const input = ref<HTMLInputElement | null>(null)
const file = ref<File | null>(null)
const uploadOpen = ref(false)
function pick(e: Event) {
  const el = e.target as HTMLInputElement
  file.value = el.files?.[0] ?? null
  el.value = '' // dieselbe Datei erneut wählbar
  if (file.value) uploadOpen.value = true
}
function manual() {
  file.value = null
  uploadOpen.value = true
}
async function create(f: File | null, info: ShotChartCreate) {
  const chart = await add(f, { gameId: info.gameId, takenOn: info.takenOn, notes: info.notes })
  if (info.recognize) {
    toast.add({ title: 'Foto gespeichert – Würfe werden erkannt', description: 'Das dauert etwa 1–2 Minuten.', color: 'success', icon: 'i-lucide-loader-circle' })
    void runRecognition(chart, info.goalMark)
  } else if (f) toast.add({ title: 'Foto gespeichert', color: 'success', icon: 'i-lucide-check' })
  else if (!f) edit(chart, [])
}

// --- Erkennen (dauert bis ~1–2 Minuten; läuft im Hintergrund weiter)
const recognizing = ref<string | null>(null)
async function runRecognition(chart: ShotChartRecord, goalMark = storedMark.value) {
  recognizing.value = chart.id
  try {
    const shots = await recognize(chart, goalMark)
    if (!shots.length) {
      toast.add({ title: 'Keine Würfe erkannt', description: 'Du kannst sie selbst eintragen.', color: 'warning' })
      return
    }
    toast.add({ title: `${shots.length} Würfe erkannt`, description: 'Bitte prüfen und speichern.', color: 'success', icon: 'i-lucide-scan-text' })
    selected.value = null
    edit(chart, shots)
  } catch (e) {
    toast.add({ title: 'Erkennung fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    recognizing.value = null
  }
}
const storedMark = useGoalMark()

// --- Editor
const editor = reactive<{ open: boolean; chart: ShotChartRecord | null; initial: Shot[] }>({ open: false, chart: null, initial: [] })
function edit(chart: ShotChartRecord, initial: Shot[] = chart.shots) {
  editor.chart = chart
  editor.initial = initial
  editor.open = true
}
const editorEntry = computed(() => (editor.chart ? ShotChartCatalog.entries([editor.chart], props.games)[0] : null))
async function saveShots(shots: Shot[]) {
  if (!editor.chart) return
  const stored = charts.value.find((c) => c.id === editor.chart!.id) ?? editor.chart
  await update({ ...stored, shots: [...ShotStats.side(stored.shots, 'own'), ...shots] })
}

// --- Ansicht
const selected = ref<string | null>(null)
const current = computed(() => entries.value.find((e) => e.chart.id === selected.value) ?? null)
const viewerOpen = computed({ get: () => !!current.value, set: (v) => !v && (selected.value = null) })
function editFromViewer(c: ShotChartRecord) {
  selected.value = null
  edit(c)
}

const showAll = ref(false)
</script>

<template>
  <SectionCard title="Wurfbilder" description="Foto vom Bogen oder Würfe selbst eintragen">
    <template #actions>
      <div class="flex gap-1">
        <UButton size="sm" variant="soft" icon="i-lucide-camera" aria-label="Foto hinzufügen" @click="input?.click()">Foto</UButton>
        <UButton size="sm" variant="soft" color="neutral" icon="i-lucide-pencil" aria-label="Würfe eintragen" @click="manual">Eintragen</UButton>
      </div>
    </template>
    <input ref="input" type="file" accept="image/*" class="hidden" @change="pick" />

    <div v-if="entries.length" class="grid grid-cols-2 gap-2">
      <button
        v-for="e in entries"
        :key="e.chart.id"
        type="button"
        class="relative overflow-hidden rounded-xl text-left ring ring-(--ui-border) active:opacity-80"
        @click="selected = e.chart.id"
      >
        <img v-if="urls.get(e.chart.id)" :src="urls.get(e.chart.id)" :alt="`Wurfbild ${e.title}`" loading="lazy" class="aspect-[3/4] w-full bg-(--ui-bg-elevated) object-cover" />
        <div v-else class="flex aspect-[3/4] w-full items-center bg-(--ui-bg)">
          <ShotCourt :shots="e.chart.shots" :label="`Würfe ${e.title}`" />
        </div>
        <UBadge v-if="e.chart.shots.length" class="absolute top-1.5 right-1.5" size="sm" color="neutral" variant="solid">{{ e.chart.shots.length }} Würfe</UBadge>
        <div v-if="recognizing === e.chart.id" class="absolute inset-x-0 top-0 flex items-center gap-1.5 bg-(--ui-bg)/90 p-2 text-xs">
          <UIcon name="i-lucide-loader-circle" class="size-4 animate-spin" /> Würfe werden erkannt …
        </div>
        <div class="p-2 text-xs">
          <p class="font-medium">{{ fmtDate(e.date) }}</p>
          <p class="truncate text-(--ui-text-muted)">{{ e.game ? e.title : e.chart.notes || 'ohne Spiel' }}</p>
        </div>
      </button>
    </div>
    <USkeleton v-else-if="status === 'pending'" class="h-24 w-full rounded-xl" />
    <div v-else class="grid grid-cols-2 gap-2">
      <button type="button" class="flex flex-col items-center gap-1 rounded-xl border border-dashed border-(--ui-border-accented) p-4 text-center text-sm text-(--ui-text-muted)" @click="input?.click()">
        <UIcon name="i-lucide-camera" class="size-6" />
        Foto vom Bogen
        <span v-if="canRecognize" class="text-xs">Würfe werden erkannt</span>
      </button>
      <button type="button" class="flex flex-col items-center gap-1 rounded-xl border border-dashed border-(--ui-border-accented) p-4 text-center text-sm text-(--ui-text-muted)" @click="manual">
        <UIcon name="i-lucide-pencil" class="size-6" />
        Selbst eintragen
        <span class="text-xs">Feld und Tor antippen</span>
      </button>
    </div>

    <!-- Auswertung über alle Wurfbilder -->
    <div v-if="allShots.length" class="mt-3 border-t border-(--ui-border) pt-3">
      <UButton variant="link" color="neutral" class="px-0" :trailing-icon="showAll ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" @click="showAll = !showAll">
        Auswertung aller Würfe ({{ allShots.length }})
      </UButton>
      <ShotSummary v-if="showAll" :shots="allShots" :roster="roster" class="mt-2" />
    </div>

    <ShotChartUpload v-model:open="uploadOpen" :file="file" :opponent="opponent" :games="games" :can-recognize="canRecognize" :save="create" />
    <ShotChartViewer
      v-model:open="viewerOpen"
      :entry="current"
      :url="current ? urls.get(current.chart.id) ?? null : null"
      :roster="roster"
      :can-recognize="canRecognize"
      :can-edit="canEdit(current?.chart)"
      :recognizing="!!current && recognizing === current.chart.id"
      :remove="remove"
      @edit="editFromViewer"
      @recognize="(c) => runRecognition(c)"
    />
    <ShotEditor
      v-model:open="editor.open"
      title="Würfe eintragen"
      :description="editorEntry ? `${fmtDate(editorEntry.date)} · ${editorEntry.game ? editorEntry.title : opponent}` : opponent"
      :initial="editor.initial"
      :roster="roster"
      :save="saveShots"
    />
  </SectionCard>
</template>
