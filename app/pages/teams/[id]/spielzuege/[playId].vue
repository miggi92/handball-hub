<script setup lang="ts">
// Ein Spielzug auf der Taktiktafel; Änderungen werden von selbst gespeichert
import { PlayNarrator, PlayText } from '#shared'
import type { PlayRecord } from '~/repositories/TrainerRepository'

const route = useRoute()
const id = String(route.params.id)
const playId = String(route.params.playId)
const { plays, status, error, add, update, remove } = usePlays(id)
const { access } = useTeamAccess(id)
const toast = useToast()
const play = computed(() => plays.value.find((p) => p.id === playId))
const list = `/teams/${id}/spielzuege`

// Speichern gebündelt: erst kurz nach der letzten Änderung, spätestens beim Verlassen
let waiting: PlayRecord | null = null
let timer: ReturnType<typeof setTimeout> | undefined
let last = Promise.resolve()
function queue(p: PlayRecord) {
  waiting = p
  clearTimeout(timer)
  timer = setTimeout(flush, 1000)
}
function flush() {
  clearTimeout(timer)
  const p = waiting
  waiting = null
  // nacheinander, damit ein älterer Stand nie einen neueren überschreibt
  if (p) last = last.then(() => update(p)).catch((e) => void toast.add({ title: 'Speichern fehlgeschlagen', description: (e as Error).message, color: 'error' }))
  return last
}
const hidden = () => document.visibilityState === 'hidden' && void flush()
// vor dem Zurückgehen speichern, damit die Liste schon den neuen Stand lädt
onBeforeRouteLeave(async () => {
  await flush()
})
onMounted(() => document.addEventListener('visibilitychange', hidden))
onBeforeUnmount(() => {
  document.removeEventListener('visibilitychange', hidden)
  void flush()
})

async function duplicate() {
  await flush()
  if (!play.value) return
  try {
    const title = `${PlayNarrator.title(play.value)} (Kopie)`.slice(0, 60)
    const copy = await add({ name: title, defense: play.value.defense, steps: play.value.steps })
    await navigateTo(`${list}/${copy.id}`)
  } catch (e) {
    toast.add({ title: 'Duplizieren fehlgeschlagen', description: (e as Error).message, color: 'error' })
  }
}
async function copyText() {
  await flush()
  if (!play.value) return
  const text = PlayText.write({ name: PlayNarrator.title(play.value), steps: play.value.steps })
  try {
    await navigator.clipboard.writeText(text)
    toast.add({ title: 'Spielzug kopiert', description: 'In einer anderen Mannschaft unter „Neuer Spielzug“ einfügen.', color: 'success' })
  } catch {
    toast.add({ title: 'Kopieren hat nicht geklappt', color: 'error' })
  }
}
async function drop() {
  if (!play.value || !confirm(`„${PlayNarrator.title(play.value)}“ löschen?`)) return
  clearTimeout(timer)
  waiting = null
  await last
  try {
    await remove(play.value)
    await navigateTo(list)
  } catch (e) {
    toast.add({ title: 'Löschen fehlgeschlagen', description: (e as Error).message, color: 'error' })
  }
}
</script>

<template>
  <div class="space-y-3">
    <UAlert v-if="error" color="error" icon="i-lucide-triangle-alert" title="Spielzug konnte nicht geladen werden" :description="error.message" />
    <template v-else-if="play">
      <h1 class="text-lg font-semibold">{{ PlayNarrator.title(play) }}</h1>
      <PlayEditor :key="play.id" :play="play" :editable="access.editPlays" @update="queue" />
      <div v-if="access.editPlays" class="grid grid-cols-3 gap-2">
        <UButton block color="neutral" variant="soft" icon="i-lucide-copy-plus" @click="duplicate">Duplizieren</UButton>
        <UButton block color="neutral" variant="soft" icon="i-lucide-copy" @click="copyText">Kopieren</UButton>
        <UButton block color="error" variant="soft" icon="i-lucide-trash-2" @click="drop">Löschen</UButton>
      </div>
    </template>
    <USkeleton v-else-if="status === 'pending' || status === 'idle'" class="h-80 w-full rounded-2xl" />
    <UAlert v-else color="warning" title="Spielzug nicht gefunden" description="Er wurde vermutlich gelöscht." />
  </div>
</template>
