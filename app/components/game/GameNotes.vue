<script setup lang="ts">
// Eigene Bewertung + Notizen des Trainers zu einem Spiel
const props = defineProps<{ teamId: string; gameId: string }>()
const repo = useTrainerRepo()
const toast = useToast()
const { data } = await useAsyncData(`note-${props.teamId}-${props.gameId}`, () => repo.getGameNote(props.teamId, props.gameId))
const rating = ref<number | null>(data.value?.rating ?? null)
const notes = ref(data.value?.notes ?? '')
const saving = ref(false)
async function save() {
  saving.value = true
  try {
    await repo.saveGameNote({ teamId: props.teamId, gameId: props.gameId, rating: rating.value, notes: notes.value || null })
    toast.add({ title: 'Notiz gespeichert', color: 'success', icon: 'i-lucide-check' })
  } catch (e) {
    toast.add({ title: 'Speichern fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div class="space-y-3">
    <RatingInput v-model="rating" />
    <UTextarea v-model="notes" :rows="3" autoresize placeholder="Was lief gut, was nicht? Was trainieren wir?" class="w-full" />
    <UButton :loading="saving" icon="i-lucide-save" @click="save">Speichern</UButton>
  </div>
</template>
