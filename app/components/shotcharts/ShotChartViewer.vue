<script setup lang="ts">
// Ein Wurfbild: Auswertung der Würfe und/oder Foto; Bearbeiten, Erkennen, Löschen
import type { ShotChartEntry } from '#shared'
import type { ShotChartRecord } from '~/repositories/TrainerRepository'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{
  entry: ShotChartEntry<ShotChartRecord> | null
  url: string | null
  roster: Map<string, string>
  canRecognize: boolean
  /** darf bearbeiten/löschen (eigenes Wurfbild oder Trainer:in/Co) */
  canEdit: boolean
  recognizing: boolean
  remove: (c: ShotChartRecord) => Promise<void>
}>()
const emit = defineEmits<{ edit: [c: ShotChartRecord]; recognize: [c: ShotChartRecord] }>()

const tab = ref<'shots' | 'photo'>('shots')
const zoom = ref(false)
const confirm = ref(false)
const busy = ref(false)
const toast = useToast()
const goalMark = useGoalMark()
const hasShots = computed(() => !!props.entry?.chart.shots.length)
watch(open, (o) => {
  zoom.value = false
  confirm.value = false
  if (o) tab.value = hasShots.value || !props.url ? 'shots' : 'photo'
})

async function del() {
  if (!props.entry) return
  busy.value = true
  try {
    await props.remove(props.entry.chart)
    toast.add({ title: 'Wurfbild gelöscht', color: 'success', icon: 'i-lucide-trash-2' })
    open.value = false
  } catch (e) {
    toast.add({ title: 'Löschen fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    busy.value = false
  }
}
</script>

<template>
  <UModal v-model:open="open" fullscreen :title="entry ? fmtDate(entry.date) : 'Wurfbild'" :description="entry?.game ? entry.title : 'ohne Spiel'">
    <template #body>
      <div v-if="entry" class="mx-auto max-w-lg space-y-3">
        <div v-if="url" class="flex gap-1 rounded-lg bg-(--ui-bg-elevated) p-1">
          <UButton class="flex-1" size="sm" block :variant="tab === 'shots' ? 'solid' : 'ghost'" color="neutral" @click="tab = 'shots'">Würfe ({{ entry.chart.shots.length }})</UButton>
          <UButton class="flex-1" size="sm" block :variant="tab === 'photo' ? 'solid' : 'ghost'" color="neutral" @click="tab = 'photo'">Foto</UButton>
        </div>

        <template v-if="tab === 'shots'">
          <ShotSummary v-if="hasShots" :shots="entry.chart.shots" :roster="roster" />
          <p v-else class="rounded-xl bg-(--ui-bg-elevated) p-4 text-center text-sm text-(--ui-text-muted)">
            Noch keine Würfe eingetragen.<template v-if="canEdit && url && canRecognize"> Lass sie aus dem Foto erkennen oder trag sie selbst ein.</template>
          </p>
          <UFormField v-if="canEdit && url && canRecognize" label="Zeichen auf dem Bogen" description="Gilt für „Aus Foto erkennen“.">
            <USelect v-model="goalMark" :items="GOAL_MARK_ITEMS" class="w-full" />
          </UFormField>
          <div v-if="canEdit" class="flex flex-wrap gap-2">
            <UButton icon="i-lucide-pencil" @click="emit('edit', entry.chart)">{{ hasShots ? 'Würfe bearbeiten' : 'Würfe eintragen' }}</UButton>
            <UButton v-if="url && canRecognize" variant="soft" icon="i-lucide-scan-text" :loading="recognizing" @click="emit('recognize', entry.chart)">
              Aus Foto erkennen
            </UButton>
          </div>
        </template>

        <template v-else-if="url">
          <div class="overflow-auto rounded-xl bg-(--ui-bg-elevated)" :class="zoom ? 'max-h-[70vh]' : ''">
            <img
              :src="url"
              :alt="`Wurfbild ${entry.title}`"
              class="mx-auto max-w-none"
              :class="zoom ? 'w-[250%] cursor-zoom-out' : 'max-h-[70vh] w-full cursor-zoom-in object-contain'"
              @click="zoom = !zoom"
            />
          </div>
          <p class="text-center text-xs text-(--ui-text-muted)">Antippen zum {{ zoom ? 'Verkleinern' : 'Vergrößern' }}</p>
        </template>

        <p v-if="entry.chart.notes" class="whitespace-pre-line text-sm">{{ entry.chart.notes }}</p>
        <div v-if="canEdit" class="flex gap-2 border-t border-(--ui-border) pt-3">
          <UButton v-if="!confirm" color="error" variant="soft" icon="i-lucide-trash-2" @click="confirm = true">Wurfbild löschen</UButton>
          <template v-else>
            <UButton color="error" icon="i-lucide-trash-2" :loading="busy" @click="del">Wirklich löschen</UButton>
            <UButton color="neutral" variant="ghost" @click="confirm = false">Abbrechen</UButton>
          </template>
        </div>
      </div>
    </template>
  </UModal>
</template>
