<script setup lang="ts">
// „Wir vs. Gegner“: Kennzahlen, Punkteverlauf und Spielphasen im direkten Vergleich
import { TeamComparison, type TeamSeason } from '#shared'

const props = defineProps<{ own: TeamSeason; opp: TeamSeason; ownLabel: string; oppLabel: string }>()
const cmp = computed(() => new TeamComparison(props.own, props.opp))
const scored = computed(() => cmp.value.segments('for'))
const conceded = computed(() => cmp.value.segments('against'))
const race = computed(() => cmp.value.pointsRace())
const withReports = computed(() => props.own.withReport > 0 && props.opp.withReport > 0)
</script>

<template>
  <div class="space-y-3">
    <SectionCard title="Wir im Vergleich" description="Saisonwerte pro Spiel · antippen für Details">
      <ComparisonBars :metrics="cmp.metrics()" :own-label="ownLabel" :opp-label="oppLabel" />
    </SectionCard>

    <SectionCard v-if="race.own.length || race.opp.length" title="Punkteverlauf" description="Punkte nach jedem Spiel (Sieg 2, Unentschieden 1)">
      <PointsRaceChart :own="race.own" :opp="race.opp" :own-label="ownLabel" :opp-label="oppLabel" />
    </SectionCard>

    <template v-if="withReports">
      <SectionCard title="Tore nach Spielphase" description="Erzielte Tore je 10 Minuten, Schnitt pro Spiel">
        <SegmentChart :goals-for="scored.own" :goals-against="scored.opp" :for-label="ownLabel" :against-label="oppLabel" />
      </SectionCard>
      <SectionCard title="Gegentore nach Spielphase" description="Kassierte Tore je 10 Minuten, Schnitt pro Spiel">
        <SegmentChart :goals-for="conceded.own" :goals-against="conceded.opp" :for-label="ownLabel" :against-label="oppLabel" />
      </SectionCard>
    </template>
  </div>
</template>
