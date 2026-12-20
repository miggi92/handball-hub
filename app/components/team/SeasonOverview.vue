<script setup lang="ts">
// Saison-Auswertung einer Mannschaft – für die eigene Mannschaft (Kader) und für Gegner gleich aufgebaut.
import { PositionStats, type TeamSeason } from '#shared'

const props = defineProps<{ season: TeamSeason; team: string }>()
const { metaFor, get, save, canEdit } = usePlayers(() => [props.team])
const meta = computed(() => metaFor(props.team))
const positions = computed(() => PositionStats.compute(props.season.players, meta.value))
const s = computed(() => props.season)
const n = computed(() => s.value.withReport)
const secondHalfFor = computed(() => s.value.goalsFor - s.value.halftimeFor)
const secondHalfAgainst = computed(() => s.value.goalsAgainst - s.value.halftimeAgainst)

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

    <SectionCard title="Tore nach Position" description="Positionen ergänzt du unten bei den Spielern">
      <PositionBars :stats="positions" />
    </SectionCard>

    <SectionCard title="Torschützen & Strafen" :description="`${n} von ${s.played} Spielen mit Spielbericht`">
      <PlayerStatsList :players="s.players" :meta="meta" season :editable="canEdit" @edit="edit" />
    </SectionCard>

    <PlayerEditDrawer v-model:open="drawerOpen" :player="editRecord" :save="save" />
  </div>
</template>
