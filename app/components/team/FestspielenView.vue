<script setup lang="ts">
// Festspiel-Status aller Spieler/innen eines Vereins, getrennt nach Männern und Frauen (Regeln aus dem Festspielen-Projekt).
// U21 (Spielerinfo) spielt sich nicht fest – das wird hier zusätzlich berücksichtigt.
import { ClubFestspielen, type FestspielenGame, type Gender } from '#shared'
import type { FestspielenPlayer } from '#shared/festspielen.js'

const props = defineProps<{ club: string; og: number; gender: Gender; highlight?: string }>()
const selected = ref(props.club)
watch(() => props.club, (c) => (selected.value = c))
const { data: clubList } = useFetch<string[]>('/api/festspielen/vereine', { query: { gender: props.gender }, server: false, default: () => [] })
const clubs = computed(() => (clubList.value.includes(props.club) ? clubList.value : [props.club, ...clubList.value]))
interface FestspielenResponse {
  updatedAt: string
  games: FestspielenGame[]
  stale: boolean
}
const query = computed(() => ({ og: props.og, club: selected.value, gender: props.gender }))
const { data, status, error } = useFetch<FestspielenResponse>('/api/festspielen', { query, server: false })
// Alter Stand wird sofort gezeigt und im Hintergrund durch den neuen ersetzt
const refreshing = ref(false)
const refreshFailed = ref(false)
watch(
  data,
  async (d) => {
    refreshing.value = refreshFailed.value = false
    if (!d?.stale) return
    refreshing.value = true
    const fresh = await $fetch<FestspielenResponse>('/api/festspielen', { query: { ...query.value, fresh: 1 } }).catch(() => null)
    if (data.value !== d) return // inzwischen anderer Verein
    refreshing.value = false
    if (fresh) data.value = fresh
    else refreshFailed.value = true
  },
  { immediate: true },
)
const words = computed(() =>
  props.gender === 'm'
    ? { title: 'Männer', scope: 'Männer, männliche A- und B-Jugend' }
    : { title: 'Frauen', scope: 'Frauen, weibliche A- und B-Jugend' },
)
const result = computed(() => (data.value ? ClubFestspielen.compute(data.value.games, selected.value, props.gender, today()) : null))
const stand = computed(() => (data.value ? new Date(data.value.updatedAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : ''))
const known = computed(() => !!result.value?.teams.length)
const missing = computed(() => (result.value?.teams ?? []).reduce((n, t) => n + t.missing, 0))

const { metaFor } = usePlayers(() => [selected.value])
const meta = computed(() => metaFor(selected.value))
const isU21 = (p: FestspielenPlayer) => !!meta.value.get(p.key)?.u21
const effective = (p: FestspielenPlayer) => (isU21(p) ? 'frei' : p.status)

const filter = ref<'alle' | 'fest' | 'frei' | 'verstoss'>('alle')
const search = ref('')
const players = computed(() => {
  const q = search.value.trim().toLocaleLowerCase('de')
  return (result.value?.players ?? []).filter(
    (p) =>
      (filter.value === 'alle' || (filter.value === 'verstoss' ? p.violations > 0 : effective(p) === filter.value)) &&
      (!q || p.name.toLocaleLowerCase('de').includes(q) || p.nr === q),
  )
})
const counts = computed(() => {
  const list = result.value?.players ?? []
  return {
    fest: list.filter((p) => effective(p) === 'fest').length,
    frei: list.filter((p) => effective(p) === 'frei').length,
    verstoss: result.value?.violations.length ?? 0,
  }
})
const filterItems = computed(() => [
  { label: 'Alle', value: 'alle' },
  { label: `Fest (${counts.value.fest})`, value: 'fest' },
  { label: `Frei (${counts.value.frei})`, value: 'frei' },
  { label: `Verstöße (${counts.value.verstoss})`, value: 'verstoss' },
])
const rank = (team: string) => `${/\s([2-9])$/.exec(team)?.[1] ?? 1}.`
const hintText = (h: FestspielenPlayer['hints'][number]) =>
  h.hint === 'bald-frei' ? `${rank(h.team)}: nach 1× Aussetzen wieder frei` : `${rank(h.team)}: beim nächsten Einsatz fest`
const open = ref<string | null>(null)
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center gap-2">
      <UBadge color="primary" variant="soft" class="shrink-0">{{ words.title }}</UBadge>
      <USelectMenu v-model="selected" :items="clubs" class="min-w-0 flex-1" :search-input="{ placeholder: 'Verein suchen …', autofocus: false }" />
    </div>
    <template v-if="status === 'pending'">
      <USkeleton class="h-40 w-full rounded-2xl" />
      <p v-if="gender === 'm'" class="text-center text-xs text-(--ui-text-muted)">Spielberichte werden ausgewertet – beim ersten Mal dauert das bis zu 30 Sekunden.</p>
    </template>
    <UAlert v-else-if="error" color="error" title="Festspielen-Daten nicht erreichbar" :description="error.message" />
    <template v-else-if="data">
      <UAlert
        v-if="!known"
        color="warning"
        icon="i-lucide-info"
        :title="`Keine ${words.title}-Mannschaft von ${selected} gefunden`"
        :description="`Ausgewertet werden ${words.scope}. Wähle oben einen anderen Verein.`"
      />
      <template v-else-if="result">
        <p v-if="refreshing" class="flex items-center gap-1.5 text-xs text-(--ui-text-muted)">
          <UIcon name="i-lucide-loader-circle" class="size-3.5 animate-spin" />Stand vom {{ stand }} – wird aktualisiert …
        </p>
        <p v-else-if="refreshFailed" class="text-xs text-warning">Stand vom {{ stand }} – Aktualisieren hat nicht geklappt.</p>
        <div class="grid grid-cols-3 gap-2">
          <StatTile label="Festgespielt" :value="counts.fest" icon="i-lucide-lock" />
          <StatTile label="Frei" :value="counts.frei" icon="i-lucide-lock-open" />
          <StatTile label="Verstöße" :value="counts.verstoss" icon="i-lucide-triangle-alert" />
        </div>
        <UAlert
          v-if="missing"
          color="warning"
          variant="soft"
          icon="i-lucide-file-question"
          :title="missing === 1 ? '1 Spiel ohne Spielbericht' : `${missing} Spiele ohne Spielbericht`"
          description="Diese Spiele fehlen in der Berechnung – der Status kann abweichen."
        />
        <UTabs v-model="filter" :items="filterItems" :content="false" size="xs" variant="link" class="w-full" />
        <UInput v-model="search" icon="i-lucide-search" placeholder="Name oder Nummer" class="w-full" />
        <SectionCard>
          <ul class="divide-y divide-(--ui-border)">
            <li v-for="p in players" :key="p.key">
              <button type="button" class="flex w-full items-center gap-3 py-2 text-left" @click="open = open === p.key ? null : p.key">
                <UIcon :name="effective(p) === 'fest' ? 'i-lucide-lock' : 'i-lucide-lock-open'" class="size-5 shrink-0" :class="p.violations ? 'text-error' : effective(p) === 'fest' ? 'text-bank-600' : 'text-success'" />
                <span class="min-w-0 flex-1">
                  <span class="block truncate text-sm font-medium">{{ p.name }} <span class="text-(--ui-text-muted)">#{{ p.nr }}</span></span>
                  <span class="block text-xs text-(--ui-text-muted)">
                    <template v-if="isU21(p)">U21 – spielt sich nicht fest</template>
                    <template v-else-if="p.status === 'fest'">fest in {{ p.lockedIn }}<template v-if="p.blocked.length"> · gesperrt für {{ p.blocked.join(', ') }}</template></template>
                    <template v-else>frei</template>
                    <template v-if="p.youth"> · Jugend</template>
                  </span>
                  <span v-for="h in p.hints" :key="h.team" class="block text-xs text-warning">{{ hintText(h) }}</span>
                </span>
                <UBadge v-if="p.violations" color="error" variant="soft">{{ p.violations }} Verstoß</UBadge>
              </button>
              <div v-if="open === p.key" class="mb-2 space-y-1 rounded-lg bg-(--ui-bg-elevated) p-2 text-xs">
                <div v-for="t in p.perTeam.filter((x) => x.played)" :key="t.team" class="flex items-center gap-2">
                  <span class="w-28 shrink-0 truncate" :class="t.team === highlight && 'font-semibold'">{{ t.team }}</span>
                  <span class="flex flex-wrap gap-0.5">
                    <span v-for="(s, i) in t.sequence" :key="i" class="inline-block size-3 rounded-sm" :class="s ? 'bg-(--viz-own)' : 'bg-(--ui-border-accented)'" :title="s ? 'gespielt' : 'nicht gespielt'" />
                  </span>
                </div>
                <p class="text-(--ui-text-muted)">Kästchen: jedes Spiel der Mannschaft, farbig = eingesetzt</p>
              </div>
            </li>
          </ul>
        </SectionCard>
        <SectionCard v-if="result.violations.length" title="Unerlaubte Einsätze">
          <ul class="space-y-2 text-sm">
            <li v-for="(v, i) in [...result.violations].reverse()" :key="i">
              <p class="font-medium">{{ v.player }} · {{ fmtDate(v.game.date) }} · {{ v.team }}</p>
              <p class="text-xs text-(--ui-text-muted)">{{ v.reasons.map((r) => r.text).join('; ') }}</p>
            </li>
          </ul>
        </SectionCard>
        <p class="text-xs text-(--ui-text-muted)">{{ words.scope }} · Datenstand {{ stand }} · Regeln aus dem Festspielen-Projekt</p>
      </template>
    </template>
  </div>
</template>
