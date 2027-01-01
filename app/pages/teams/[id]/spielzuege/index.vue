<script setup lang="ts">
// Spielzüge der Mannschaft: Liste, neuer Spielzug (Abwehr oder Vorlage wählen), kopierten Spielzug einfügen
import { PlayFormations, PlayNarrator, PlayTemplates, PlayText, type Defense, type PlaySide, type PlayStep } from '#shared'

const id = String(useRoute().params.id)
const { plays, status, error, add } = usePlays(id)
const { access } = useTeamAccess(id)
const toast = useToast()
const open = ref(false)
const pasted = ref('')
const side = ref<PlaySide>('links')
const busy = ref(false)

async function create(play: { name?: string | null; defense: Defense; steps: PlayStep[] }) {
  busy.value = true
  try {
    const saved = await add({ name: null, ...play })
    open.value = false
    await navigateTo(`/teams/${id}/spielzuege/${saved.id}`)
  } catch (e) {
    toast.add({ title: 'Anlegen fehlgeschlagen', description: (e as Error).message, color: 'error' })
  } finally {
    busy.value = false
  }
}
function paste() {
  try {
    void create(PlayText.read(pasted.value))
  } catch (e) {
    toast.add({ title: (e as Error).message, color: 'error' })
  }
}
const info = (d: Defense, steps: PlayStep[]) => `${d === 'ohne' ? 'ohne Abwehr' : `gegen ${d}`} · ${steps.length === 2 ? '1 Schritt' : `${steps.length - 1} Schritte`}`
</script>

<template>
  <div class="space-y-3">
    <UButton v-if="access.editPlays" block size="lg" icon="i-lucide-plus" @click="open = true">Neuer Spielzug</UButton>
    <UAlert v-if="error" color="error" icon="i-lucide-triangle-alert" title="Spielzüge konnten nicht geladen werden" :description="error.message" />
    <USkeleton v-else-if="status === 'pending' && !plays.length" class="h-32 w-full rounded-2xl" />
    <SectionCard v-else-if="plays.length">
      <ul class="divide-y divide-(--ui-border)">
        <li v-for="p in plays" :key="p.id">
          <NuxtLink :to="`/teams/${id}/spielzuege/${p.id}`" class="flex items-center gap-3 py-3">
            <UIcon name="i-lucide-route" class="size-5 shrink-0 text-(--ui-primary)" />
            <span class="min-w-0 flex-1">
              <span class="block font-medium">{{ PlayNarrator.title(p) }}</span>
              <span class="block text-xs text-(--ui-text-muted)">{{ info(p.defense, p.steps) }}</span>
            </span>
            <UIcon name="i-lucide-chevron-right" class="size-4 text-(--ui-text-muted)" />
          </NuxtLink>
        </li>
      </ul>
    </SectionCard>
    <p v-else class="py-8 text-center text-sm text-(--ui-text-muted)">
      {{ access.editPlays ? 'Noch keine Spielzüge. Leg den ersten an oder übernimm einen Standardspielzug.' : 'Noch keine Spielzüge.' }}
    </p>

    <UModal v-model:open="open" title="Neuer Spielzug" description="Gegen welche Abwehr?">
      <template #body>
        <div class="space-y-5">
          <div class="grid grid-cols-2 gap-2">
            <UButton v-for="d in PlayFormations.DEFENSES" :key="d" block size="lg" color="neutral" variant="soft" :disabled="busy" @click="create({ defense: d, steps: PlayFormations.create(d) })">
              {{ d === 'ohne' ? 'Ohne Abwehr' : d }}
            </UButton>
          </div>
          <div>
            <div class="mb-2 flex items-center justify-between gap-2">
              <p class="text-sm font-medium">Standardspielzug übernehmen</p>
              <div class="flex gap-1" role="group" aria-label="Seite, auf der es losgeht">
                <UButton v-for="s in (['links', 'rechts'] as const)" :key="s" size="sm" color="neutral" :variant="side === s ? 'solid' : 'soft'" :aria-pressed="side === s" @click="side = s">{{ s === 'links' ? 'Links' : 'Rechts' }}</UButton>
              </div>
            </div>
            <ul class="divide-y divide-(--ui-border) rounded-lg bg-(--ui-bg-elevated)/50">
              <li v-for="t in PlayTemplates.LIST" :key="t.key">
                <button type="button" class="flex w-full items-center gap-3 px-3 py-2.5 text-left disabled:opacity-60" :disabled="busy" :data-template="t.key" @click="create({ ...PlayTemplates.create(t.key, side), name: `${t.title}, ${side}` })">
                  <span class="min-w-0 flex-1">
                    <span class="block font-medium">{{ t.title }} <span class="text-xs font-normal text-(--ui-text-muted)">gegen {{ t.defense }}</span></span>
                    <span class="block text-xs text-(--ui-text-muted)">{{ t.hint }}</span>
                  </span>
                  <UIcon name="i-lucide-plus" class="size-4 shrink-0 text-(--ui-primary)" />
                </button>
              </li>
            </ul>
          </div>
          <div>
            <UFormField label="Kopierten Spielzug einfügen"><UTextarea v-model="pasted" :rows="2" class="w-full" :placeholder="`${PlayText.PREFIX} …`" /></UFormField>
            <UButton class="mt-2" block variant="soft" icon="i-lucide-clipboard-paste" :disabled="busy || !pasted.trim()" @click="paste">Einfügen</UButton>
          </div>
        </div>
      </template>
    </UModal>
  </div>
</template>
