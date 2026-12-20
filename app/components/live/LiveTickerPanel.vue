<script setup lang="ts">
// Liveticker von handball4all zum laufenden Spiel: Spielstand, Spielzeit, letzte Meldungen.
// Der Ticker-Schlüssel steht nur im Spielplan, solange das Spiel live ist -> erst danach suchen, dann Ticker abfragen.
import { LiveClock, type Game, type LiveTicker } from '#shared'

const props = defineProps<{ og?: number; leagueId: number; game: Game }>()
const emit = defineEmits<{ time: [seconds: number] }>()

const api = useH4a(props.og)
const token = ref<string | null>(props.game.ticker ?? null)
const ticker = ref<LiveTicker | null>(null)
const error = ref<string | null>(null)
const lastUpdate = ref<Date | null>(null)

async function findToken() {
  try {
    const live = await api.live(props.leagueId)
    token.value = live.find((g) => g.id === props.game.id)?.ticker ?? token.value
  } catch {
    // ohne Netz: später erneut versuchen
  }
}
async function loadTicker() {
  if (!token.value) return
  try {
    ticker.value = await api.ticker(token.value)
    lastUpdate.value = new Date()
    error.value = null
  } catch (e) {
    error.value = (e as Error).message
  }
}

let tokenTimer: ReturnType<typeof setInterval> | undefined
let tickerTimer: ReturnType<typeof setInterval> | undefined
onMounted(() => {
  void findToken().then(loadTicker)
  tokenTimer = setInterval(() => !token.value && findToken().then(loadTicker), 60_000)
  // wie der offizielle Ticker alle 15 Sekunden
  tickerTimer = setInterval(() => document.visibilityState === 'visible' && loadTicker(), 15_000)
})
onBeforeUnmount(() => (clearInterval(tokenTimer), clearInterval(tickerTimer)))

const latest = computed(() => ticker.value?.events.slice(0, 8) ?? [])
const sideName = (s: 'home' | 'guest' | null) => (s === 'home' ? props.game.home : s === 'guest' ? props.game.guest : '')
const open = ref(true)
</script>

<template>
  <SectionCard title="Liveticker" :description="lastUpdate ? `handball4all · ${lastUpdate.toLocaleTimeString('de-DE')}` : 'handball4all'">
    <template v-if="ticker" #actions>
      <UButton size="xs" variant="ghost" color="neutral" :icon="open ? 'i-lucide-chevron-up' : 'i-lucide-chevron-down'" :aria-label="open ? 'Einklappen' : 'Aufklappen'" @click="open = !open" />
    </template>
    <div v-if="ticker">
      <div class="flex items-center justify-between gap-2">
        <p class="tabular text-2xl font-extrabold">{{ ticker.homeScore ?? '–' }}:{{ ticker.guestScore ?? '–' }}</p>
        <div class="text-right text-xs text-(--ui-text-muted)">
          <p v-if="ticker.time != null" class="tabular">{{ LiveClock.format(ticker.time) }}</p>
          <p v-if="ticker.status">{{ ticker.status }}</p>
        </div>
        <UButton v-if="ticker.time != null" size="xs" variant="soft" color="neutral" icon="i-lucide-timer-reset" @click="emit('time', ticker.time)">Zeit übernehmen</UButton>
      </div>
      <ul v-if="open && latest.length" class="mt-2 divide-y divide-(--ui-border) text-sm">
        <li v-for="(e, i) in latest" :key="i" class="flex gap-2 py-1.5">
          <span class="tabular w-10 shrink-0 text-xs text-(--ui-text-muted)">{{ LiveClock.minute(e.t) }}</span>
          <span class="min-w-0 flex-1">
            {{ e.text }}
            <span v-if="e.side" class="block truncate text-xs text-(--ui-text-muted)">{{ sideName(e.side) }}</span>
          </span>
          <span v-if="e.score" class="tabular shrink-0 text-xs font-semibold">{{ e.score }}</span>
        </li>
      </ul>
      <p v-if="error" class="mt-2 text-xs text-(--ui-error)">Aktualisierung fehlgeschlagen – nächster Versuch gleich.</p>
    </div>
    <p v-else class="text-sm text-(--ui-text-muted)">
      <UIcon name="i-lucide-radio" class="size-4 align-[-3px]" />
      Der Liveticker erscheint hier, sobald das Spiel bei handball4all live ist.
    </p>
  </SectionCard>
</template>
