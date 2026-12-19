<script setup lang="ts">
// Spielerinfos bearbeiten (eigene und gegnerische Spieler), als Bottom-Sheet fürs Handy
import { POSITIONS, POSITION_KEYS } from '#shared'
import type { PlayerRecord } from '~/repositories/TrainerRepository'

const open = defineModel<boolean>('open', { default: false })
const props = defineProps<{ player: PlayerRecord | null; save: (player: PlayerRecord) => Promise<void> }>()

const form = ref<PlayerRecord | null>(null)
watch(
  () => [open.value, props.player] as const,
  ([o, p]) => {
    if (o && p) form.value = { ...p }
  },
  { immediate: true },
)
const positionItems = [{ label: '–', value: null }, ...POSITION_KEYS.map((k) => ({ label: `${k} · ${POSITIONS[k]}`, value: k }))]
const handItems = [{ label: '–', value: null }, { label: 'Rechts', value: 'rechts' }, { label: 'Links', value: 'links' }]
const saving = ref(false)
const notes = computed({ get: () => form.value?.notes ?? '', set: (v: string) => form.value && (form.value.notes = v || null) })
const toast = useToast()

async function submit() {
  if (!form.value) return
  saving.value = true
  try {
    await props.save({ ...form.value, birthYear: form.value.birthYear ? Number(form.value.birthYear) : null })
    toast.add({ title: 'Gespeichert', color: 'success', icon: 'i-lucide-check' })
    open.value = false
  } catch (e) {
    toast.add({ title: 'Speichern fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <UDrawer v-model:open="open" :title="form?.name" :description="form?.club">
    <template #body>
      <form v-if="form" class="space-y-4 pb-4" @submit.prevent="submit">
        <div class="grid grid-cols-2 gap-3">
          <UFormField label="Position">
            <USelect v-model="form.position" :items="positionItems" class="w-full" />
          </UFormField>
          <UFormField label="2. Position">
            <USelect v-model="form.secondPosition" :items="positionItems" class="w-full" />
          </UFormField>
          <UFormField label="Jahrgang">
            <UInput v-model.number="form.birthYear" type="number" inputmode="numeric" placeholder="z. B. 2006" class="w-full" />
          </UFormField>
          <UFormField label="Wurfhand">
            <USelect v-model="form.throwingHand" :items="handItems" class="w-full" />
          </UFormField>
        </div>
        <div class="flex flex-col gap-3">
          <USwitch v-model="form.u21" label="U21-Spieler/in" description="Spielt sich bei den Aktiven nicht fest" />
          <USwitch v-model="form.youth" label="Jugendspieler/in" description="Auch in einer Jugendmannschaft gemeldet" />
        </div>
        <UFormField label="Notizen" description="z. B. Stärken, Wurfbild, Abwehrverhalten">
          <UTextarea v-model="notes" :rows="4" autoresize class="w-full" />
        </UFormField>
        <UButton type="submit" block size="lg" :loading="saving" icon="i-lucide-save">Speichern</UButton>
      </form>
    </template>
  </UDrawer>
</template>
