<script setup lang="ts">
// Wurfbilder (Fotos von Wurfbild-Bögen) zu einem Gegner: Galerie, Hochladen, Ansehen
import { ShotChartCatalog, type Game } from '#shared'

const props = defineProps<{ teamId: string; opponent: string; games: Game[] }>()
const { charts, urls, status, add, remove } = useShotCharts(() => props.teamId, () => props.opponent)
const entries = computed(() => ShotChartCatalog.entries(charts.value, props.games))

const input = ref<HTMLInputElement | null>(null)
const file = ref<File | null>(null)
const uploadOpen = ref(false)
function pick(e: Event) {
  const el = e.target as HTMLInputElement
  file.value = el.files?.[0] ?? null
  el.value = '' // dieselbe Datei erneut wählbar
  if (file.value) uploadOpen.value = true
}

const selected = ref<string | null>(null)
const current = computed(() => entries.value.find((e) => e.chart.id === selected.value) ?? null)
const viewerOpen = computed({ get: () => !!current.value, set: (v) => !v && (selected.value = null) })
</script>

<template>
  <SectionCard title="Wurfbilder" description="Fotos eurer Wurfbild-Bögen – auch im PDF">
    <template #actions>
      <UButton size="sm" variant="soft" icon="i-lucide-camera" @click="input?.click()">Foto</UButton>
    </template>
    <input ref="input" type="file" accept="image/*" class="hidden" @change="pick" />

    <div v-if="entries.length" class="grid grid-cols-2 gap-2">
      <button
        v-for="e in entries"
        :key="e.chart.id"
        type="button"
        class="overflow-hidden rounded-xl text-left ring ring-(--ui-border) active:opacity-80"
        @click="selected = e.chart.id"
      >
        <img v-if="urls.get(e.chart.id)" :src="urls.get(e.chart.id)" :alt="`Wurfbild ${e.title}`" loading="lazy" class="aspect-[3/4] w-full bg-(--ui-bg-elevated) object-cover" />
        <div v-else class="aspect-[3/4] w-full bg-(--ui-bg-elevated)" />
        <div class="p-2 text-xs">
          <p class="font-medium">{{ fmtDate(e.date) }}</p>
          <p class="truncate text-(--ui-text-muted)">{{ e.game ? e.title : e.chart.notes || 'ohne Spiel' }}</p>
        </div>
      </button>
    </div>
    <USkeleton v-else-if="status === 'pending'" class="h-24 w-full rounded-xl" />
    <button
      v-else
      type="button"
      class="flex w-full flex-col items-center gap-1 rounded-xl border border-dashed border-(--ui-border-accented) p-5 text-sm text-(--ui-text-muted)"
      @click="input?.click()"
    >
      <UIcon name="i-lucide-image-plus" class="size-6" />
      Foto vom Wurfbild-Bogen hochladen
    </button>

    <ShotChartUpload v-model:open="uploadOpen" :file="file" :opponent="opponent" :games="games" :save="add" />
    <ShotChartViewer v-model:open="viewerOpen" :entry="current" :url="current ? urls.get(current.chart.id) ?? null : null" :remove="remove" />
  </SectionCard>
</template>
