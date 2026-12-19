<script setup lang="ts">
// Wurfbild im Vollbild; Tippen zoomt hinein (zum Lesen der Nummern), Löschen mit Rückfrage
import type { ShotChartEntry } from '#shared'
import type { ShotChartRecord } from '~/repositories/TrainerRepository'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ entry: ShotChartEntry<ShotChartRecord> | null; url: string | null; remove: (c: ShotChartRecord) => Promise<void> }>()

const zoom = ref(false)
const confirm = ref(false)
const busy = ref(false)
const toast = useToast()
watch(open, () => {
  zoom.value = false
  confirm.value = false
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
      <div v-if="entry" class="space-y-3">
        <div class="overflow-auto rounded-xl bg-(--ui-bg-elevated)" :class="zoom ? 'max-h-[70vh]' : ''">
          <img
            v-if="url"
            :src="url"
            :alt="`Wurfbild ${entry.title}`"
            class="mx-auto max-w-none cursor-zoom-in"
            :class="zoom ? 'w-[250%] cursor-zoom-out' : 'max-h-[70vh] w-full object-contain'"
            @click="zoom = !zoom"
          />
        </div>
        <p class="text-center text-xs text-(--ui-text-muted)">Antippen zum {{ zoom ? 'Verkleinern' : 'Vergrößern' }}</p>
        <p v-if="entry.chart.notes" class="whitespace-pre-line text-sm">{{ entry.chart.notes }}</p>
        <div class="flex gap-2">
          <UButton v-if="!confirm" color="error" variant="soft" icon="i-lucide-trash-2" @click="confirm = true">Löschen</UButton>
          <template v-else>
            <UButton color="error" icon="i-lucide-trash-2" :loading="busy" @click="del">Wirklich löschen</UButton>
            <UButton color="neutral" variant="ghost" @click="confirm = false">Abbrechen</UButton>
          </template>
        </div>
      </div>
    </template>
  </UModal>
</template>
