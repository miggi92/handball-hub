<script setup lang="ts">
// Auswertung digitaler Würfe: Grafik + Tabelle je Rückennummer (antippen = nur diese Würfe hervorheben)
import { SHOT_ZONES, ShotStats, type Shot } from '#shared'

const props = defineProps<{ shots: Shot[]; roster: Map<string, string> }>()
const rows = computed(() => ShotStats.byPlayer(props.shots))
const team = computed(() => ShotStats.tally(props.shots))
const selected = ref<string | null>(null)
const corner = (c: string | null) => (c ? c.replace('-', ' ') : '–')
</script>

<template>
  <div class="space-y-3">
    <p class="text-sm">
      <span class="font-semibold">{{ team.shots }} Würfe</span> · {{ team.goals }} Tore
      <span v-if="team.quote != null" class="text-(--ui-text-muted)">({{ team.quote }} %)</span>
      <span v-if="team.open" class="text-(--ui-text-muted)"> · {{ team.open }} ohne Ergebnis</span>
    </p>
    <div class="rounded-xl ring ring-(--ui-border)">
      <ShotCourt :shots="shots" :highlight="selected" :label="selected ? `Würfe von Nr. ${selected}` : 'Alle Würfe'" />
    </div>
    <ShotLegend />
    <div class="-mx-1 overflow-x-auto">
      <table class="w-full text-sm whitespace-nowrap">
        <thead class="text-left text-xs text-(--ui-text-muted)">
          <tr>
            <th class="px-1 py-1 font-medium">Nr</th>
            <th class="px-1 py-1 font-medium">Name</th>
            <th class="px-1 py-1 text-right font-medium">Würfe</th>
            <th class="px-1 py-1 text-right font-medium">Tore</th>
            <th class="px-1 py-1 text-right font-medium">Quote</th>
            <th class="px-1 py-1 font-medium">meist von</th>
            <th class="px-1 py-1 font-medium">Lieblingsecke</th>
          </tr>
        </thead>
        <tbody class="divide-y divide-(--ui-border)">
          <tr
            v-for="r in rows"
            :key="r.nr"
            class="cursor-pointer"
            :class="selected === r.nr && 'bg-(--ui-bg-elevated)'"
            @click="selected = selected === r.nr ? null : r.nr"
          >
            <td class="px-1 py-1.5 tabular-nums">{{ r.nr }}</td>
            <td class="max-w-28 truncate px-1 py-1.5">{{ roster.get(r.nr) ?? '–' }}</td>
            <td class="px-1 py-1.5 text-right tabular-nums">{{ r.shots }}</td>
            <td class="px-1 py-1.5 text-right font-semibold tabular-nums">{{ r.goals }}</td>
            <td class="px-1 py-1.5 text-right tabular-nums">{{ r.quote != null ? `${r.quote} %` : '–' }}</td>
            <td class="whitespace-nowrap px-1 py-1.5">{{ r.mainZone ? SHOT_ZONES[r.mainZone] : '–' }}</td>
            <td class="whitespace-nowrap px-1 py-1.5">{{ corner(r.mainCorner) }}</td>
          </tr>
        </tbody>
      </table>
    </div>
    <p class="text-xs text-(--ui-text-muted)">Zeile antippen hebt die Würfe dieser Nummer hervor.</p>
  </div>
</template>
