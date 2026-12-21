<script setup lang="ts">
// Saison-Auswertung einer Mannschaft – für die eigene Mannschaft (Kader) und für Gegner gleich aufgebaut.
import { LeagueRanks, PositionStats, type Record3, type TeamSeason } from '#shared'

/** league = alle Mannschaften der Liga (für den Liga-Vergleich) */
const props = defineProps<{ season: TeamSeason; team: string; league?: Record<string, TeamSeason> }>()
const { metaFor, get, save, canEdit } = usePlayers(() => [props.team])
const meta = computed(() => metaFor(props.team))
const positions = computed(() => PositionStats.compute(props.season.players, meta.value))
const s = computed(() => props.season)
const n = computed(() => s.value.withReport)
const secondHalfFor = computed(() => s.value.goalsFor - s.value.halftimeFor)
const secondHalfAgainst = computed(() => s.value.goalsAgainst - s.value.halftimeAgainst)

const more = computed(() => s.value.more ?? null)
const rec = (r: Record3) => `${r.won}-${r.draw}-${r.lost}`
const games = (r: Record3) => r.won + r.draw + r.lost
const minutes = (sec: number | null | undefined) => (sec == null ? '–' : `${Math.round(sec / 60)} min`)
const ranks = computed(() => (props.league ? LeagueRanks.of(props.team, props.league) : []))
const rankValue = (v: number | null, unit: string) => (v == null ? '–' : `${v.toLocaleString('de-DE')}${unit ? ' %' : ''}`)

const editing = ref<string | null>(null)
const drawerOpen = ref(false)
const editRecord = computed(() => (editing.value ? get(props.team, editing.value) : null))
function edit(name: string) {
  editing.value = name
  drawerOpen.value = true
}
</script>

<template>
  <div class="space-y-4">
    <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
      <StatTile label="Bilanz" :value="`${s.won}-${s.draw}-${s.lost}`" :hint="`Heim ${s.home.won}-${s.home.draw}-${s.home.lost} · Ausw. ${s.away.won}-${s.away.draw}-${s.away.lost}`" icon="i-lucide-trophy" />
      <StatTile label="Tore / Spiel" :value="`${perGame(s.goalsFor, s.played)} : ${perGame(s.goalsAgainst, s.played)}`" :hint="`gesamt ${s.goalsFor}:${s.goalsAgainst}`" icon="i-lucide-goal" />
      <StatTile label="7m-Quote" :value="quote(s.sevenMGoals, s.sevenMAttempts)" :hint="`${s.sevenMGoals}/${s.sevenMAttempts} · Gegner ${quote(s.sevenMGoalsAgainst, s.sevenMAttemptsAgainst)}`" icon="i-lucide-crosshair" />
      <StatTile label="2 Min / Spiel" :value="perGame(s.twoMin, n)" :hint="`Gegner ${perGame(s.twoMinAgainst, n)} · ${s.disq}× Rot`" icon="i-lucide-timer" />
      <StatTile label="Überzahl" :value="`${s.goalsPowerplay}:${s.concededPowerplay}`" hint="Tore mit Gegner in Zeitstrafe" icon="i-lucide-users" />
      <StatTile label="Unterzahl" :value="`${s.goalsShorthanded}:${s.concededShorthanded}`" hint="Tore mit eigener Zeitstrafe" icon="i-lucide-user-minus" />
      <StatTile label="1. Halbzeit" :value="`${perGame(s.halftimeFor, s.played)} : ${perGame(s.halftimeAgainst, s.played)}`" hint="Tore pro Spiel" />
      <StatTile label="2. Halbzeit" :value="`${perGame(secondHalfFor, s.played)} : ${perGame(secondHalfAgainst, s.played)}`" hint="Tore pro Spiel" />
      <StatTile label="Auszeiten" :value="perGame(s.timeouts, n)" hint="pro Spiel" icon="i-lucide-pause" />
    </div>

    <SectionCard v-if="s.form.length" title="Form" description="Letzte 5 Spiele">
      <FormStrip :rows="s.form" />
    </SectionCard>

    <SectionCard v-if="n" title="Tore nach Spielphase">
      <SegmentChart :goals-for="s.segmentsFor" :goals-against="s.segmentsAgainst" :games="n" />
    </SectionCard>

    <SectionCard v-if="more" title="Mehr Statistik" :description="`Flaute, erstes Tor und Läufe aus ${more.withEvents} Spielen mit Spielverlauf`">
      <div class="grid grid-cols-2 gap-2 sm:grid-cols-3">
        <StatTile label="Knappe Spiele" :value="rec(more.close)" :hint="`max. 2 Tore Unterschied · deutlich (6+) ${rec(more.clear)}`" icon="i-lucide-scale" />
        <StatTile label="Zur Pause vorne" :value="games(more.atHalftime.leading) ? rec(more.atHalftime.leading) : '–'" :hint="`hinten ${games(more.atHalftime.trailing) ? rec(more.atHalftime.trailing) : '–'} · gleich ${games(more.atHalftime.level) ? rec(more.atHalftime.level) : '–'}`" icon="i-lucide-flag" />
        <StatTile label="Erstes Tor geworfen" :value="games(more.scoredFirst) ? rec(more.scoredFirst) : '–'" :hint="`Erstes Tor kassiert ${games(more.concededFirst) ? rec(more.concededFirst) : '–'}`" icon="i-lucide-zap" />
        <StatTile label="Heim (Tore/Spiel)" :value="`${perGame(more.home.goalsFor, more.home.played)} : ${perGame(more.home.goalsAgainst, more.home.played)}`" :hint="`Auswärts ${perGame(more.away.goalsFor, more.away.played)} : ${perGame(more.away.goalsAgainst, more.away.played)}`" icon="i-lucide-house" />
        <StatTile label="Ø längste Torflaute" :value="minutes(more.droughtAvg)" :hint="more.droughtMax ? `max. ${minutes(more.droughtMax.seconds)} gegen ${more.droughtMax.opponent}` : undefined" icon="i-lucide-hourglass" />
        <StatTile label="Läufe ab 4 Toren" :value="`${more.runsFor} : ${more.runsAgainst}`" hint="Spiele mit eigenem / gegnerischem Lauf" icon="i-lucide-trending-up" />
        <StatTile label="Torschütz:innen" :value="more.scorersAvg != null ? more.scorersAvg.toLocaleString('de-DE') : '–'" hint="verschiedene pro Spiel" icon="i-lucide-users-round" />
      </div>
      <template v-if="n && (more.penaltySegments.some(Boolean) || more.penaltySegmentsAgainst.some(Boolean))">
        <p class="mt-4 mb-1 text-xs font-medium text-(--ui-text-muted)">Zeitstrafen je Spielphase (pro Spiel)</p>
        <SegmentChart :goals-for="more.penaltySegments" :goals-against="more.penaltySegmentsAgainst" :games="n" :for-label="team" against-label="Gegner" />
      </template>
    </SectionCard>

    <SectionCard v-if="ranks.length" title="Im Liga-Vergleich" description="Platz unter allen Mannschaften der Liga (1 = bester Wert) und Liga-Schnitt">
      <ul class="divide-y divide-(--ui-border) text-sm">
        <li v-for="r in ranks" :key="r.key" class="flex items-center gap-2 py-1.5">
          <span class="min-w-0 flex-1 truncate">{{ r.label }}</span>
          <span class="tabular w-14 text-right font-semibold">{{ rankValue(r.value, r.unit) }}</span>
          <span class="tabular w-16 text-right text-xs text-(--ui-text-muted)">Ø {{ rankValue(r.avg, r.unit) }}</span>
          <UBadge
            v-if="r.rank != null"
            :color="r.rank <= Math.ceil(r.of / 4) ? 'success' : r.rank > r.of - Math.ceil(r.of / 4) ? 'error' : 'neutral'"
            variant="soft"
            size="sm"
            class="tabular w-14 justify-center"
          >{{ r.rank }}. / {{ r.of }}</UBadge>
        </li>
      </ul>
    </SectionCard>

    <SectionCard title="Tore nach Position" description="Positionen ergänzt du unten bei den Spielern">
      <PositionBars :stats="positions" />
    </SectionCard>

    <SectionCard title="Torschützen & Strafen" :description="`${n} von ${s.played} Spielen mit Spielbericht`">
      <PlayerStatsList :players="s.players" :meta="meta" season :editable="canEdit" @edit="edit" />
    </SectionCard>

    <PlayerEditDrawer v-model:open="drawerOpen" :player="editRecord" :save="save" />
  </div>
</template>
