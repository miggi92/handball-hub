<script setup lang="ts">
// Saison-Rückblick: Zahlen auswählen, Text für Social Media kopieren oder teilen
import { SeasonRecap, type TeamSeason } from '#shared'
import { TextShare } from '~/services/TextShare'

const props = defineProps<{ teamId: string; season: TeamSeason }>()
const toast = useToast()
const { startPoints, start, travel } = useSeasonTravel(() => props.teamId)

const title = ref('Unsere Saison bisher ✨')
const hidden = ref<string[]>([])
const withName = ref(false)
const showExplanations = ref(false)

const startItems = computed(() => startPoints.value.map((v) => ({ label: v.town, value: v.postal })))
const lines = computed(() => SeasonRecap.lines(props.season, travel.value?.total ?? null))
const topSevenM = computed(() => SeasonRecap.topSevenM(props.season.players))
const selected = computed(() =>
  lines.value
    .filter((l) => !hidden.value.includes(l.key))
    .map((l) => (l.key === 'sevenM' && withName.value && topSevenM.value ? { ...l, value: `${l.value} (${topSevenM.value})` } : l)),
)
const text = computed(() => SeasonRecap.text(title.value, selected.value))
const explanations = computed(() => SeasonRecap.explanations(selected.value))

function toggle(key: string, on: boolean) {
  hidden.value = on ? hidden.value.filter((k) => k !== key) : [...hidden.value, key]
}
async function send(content: string, how: 'share' | 'copy') {
  const r = await new TextShare(content)[how]()
  if (r === 'copied') toast.add({ title: 'Text kopiert', color: 'success', icon: 'i-lucide-copy' })
  if (r === 'failed') toast.add({ title: 'Kopieren nicht möglich', description: 'Bitte den Text in der Vorschau markieren.', color: 'error' })
}
</script>

<template>
  <div class="space-y-4">
    <UAlert
      v-if="season.withReport < season.played"
      color="warning"
      variant="soft"
      icon="i-lucide-file-warning"
      :title="`Spielberichte: ${season.withReport} von ${season.played}`"
      description="Karten, Strafen und 7-Meter zählen nur Spiele mit Bericht."
    />

    <SectionCard title="Zahlen" description="Abwählen, was nicht in den Beitrag soll">
      <ul class="divide-y divide-(--ui-border)">
        <li v-for="l in lines" :key="l.key">
          <label class="flex min-h-11 cursor-pointer items-center gap-3 py-2">
            <UCheckbox :model-value="!hidden.includes(l.key)" :aria-label="l.label" @update:model-value="toggle(l.key, $event === true)" />
            <span class="min-w-0 flex-1 text-sm">{{ l.label }}</span>
            <span class="tabular font-semibold">{{ l.value }}</span>
          </label>
        </li>
      </ul>
      <USwitch v-if="topSevenM && !hidden.includes('sevenM')" v-model="withName" class="mt-3" :label="`Bei den 7-Metern „${topSevenM}“ nennen`" />
    </SectionCard>

    <SectionCard v-if="travel?.trips.length" title="Gefahrene Kilometer" description="Geschätzt: Luftlinie zwischen den Orten plus 30 %, hin und zurück">
      <UFormField v-if="startItems.length > 1" label="Abfahrt" class="mb-2">
        <USelect v-model="start" :items="startItems" class="w-full" />
      </UFormField>
      <ul class="divide-y divide-(--ui-border) text-sm">
        <li v-for="t in travel.trips" :key="t.gameId" class="flex items-center gap-2 py-1.5">
          <span class="tabular w-20 shrink-0 text-(--ui-text-muted)">{{ fmtDate(t.date) }}</span>
          <span class="min-w-0 flex-1 truncate">{{ t.opponent }} · {{ t.town }}</span>
          <span class="tabular font-semibold">{{ t.km == null ? '–' : `${t.km} km` }}</span>
        </li>
      </ul>
      <p v-if="travel.unknown" class="mt-2 text-xs text-(--ui-text-muted)">{{ travel.unknown }} × Ort unbekannt, nicht in der Summe.</p>
    </SectionCard>

    <SectionCard title="Text für den Beitrag">
      <div class="space-y-3">
        <UFormField label="Überschrift">
          <UInput v-model="title" class="w-full" />
        </UFormField>
        <p class="rounded-xl bg-(--ui-bg-muted) p-4 text-center text-sm leading-relaxed whitespace-pre-line select-text">{{ text }}</p>
        <div class="grid grid-cols-2 gap-2">
          <UButton block size="lg" icon="i-lucide-copy" label="Kopieren" @click="send(text, 'copy')" />
          <UButton block size="lg" variant="soft" icon="i-lucide-share-2" label="Teilen" @click="send(text, 'share')" />
        </div>
      </div>
    </SectionCard>

    <UButton
      v-if="explanations"
      block
      color="neutral"
      variant="ghost"
      icon="i-lucide-circle-help"
      :trailing-icon="showExplanations ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'"
      :label="showExplanations ? 'Erklärungen ausblenden' : 'Erklärungen anzeigen'"
      :aria-expanded="showExplanations"
      @click="showExplanations = !showExplanations"
    />
    <SectionCard v-if="explanations && showExplanations" title="Erklärungen" description="Was hinter den ausgewählten Zahlen steckt – nicht Teil des Beitragstexts">
      <p class="rounded-xl bg-(--ui-bg-muted) p-4 text-sm leading-relaxed whitespace-pre-line select-text">{{ explanations }}</p>
      <div class="mt-3 grid grid-cols-2 gap-2">
        <UButton block size="lg" icon="i-lucide-copy" label="Kopieren" aria-label="Erklärungen kopieren" @click="send(explanations, 'copy')" />
        <UButton block size="lg" variant="soft" icon="i-lucide-share-2" label="Teilen" aria-label="Erklärungen teilen" @click="send(explanations, 'share')" />
      </div>
    </SectionCard>
  </div>
</template>
