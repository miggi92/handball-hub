<script setup lang="ts">
// Auswertung einer Live-Erfassung auf der Spielseite: je Mannschaft Würfe, Verlauf in 10-Minuten-Abschnitten
// und die Torhüter:innen (gemessen an den Würfen der anderen Mannschaft).
import type { LiveReportModel, ShotSide } from '#shared'

const props = defineProps<{ model: LiveReportModel; rosters: Record<ShotSide, Map<string, string>> }>()
const side = ref<ShotSide>('own')
const r = computed(() => props.model[side.value])
const maxShots = computed(() => Math.max(1, ...r.value.timeline.map((s) => s.shots)))
</script>

<template>
  <div class="space-y-3">
    <UTabs v-model="side" :items="[{ label: model.own.name, value: 'own' }, { label: model.opp.name, value: 'opp' }]" :content="false" size="sm" />
    <p v-if="r.coverage != null" class="text-xs text-(--ui-text-muted)">
      <UIcon name="i-lucide-clipboard-check" class="size-3 align-[-1px]" /> Erfasst: {{ r.tally.goals }} von {{ r.actualGoals }} Toren ({{ r.coverage }} %)
    </p>

    <ShotSummary :shots="r.shots" :roster="rosters[side]" />

    <div v-if="r.timeline.length">
      <p class="mb-1 text-xs font-medium text-(--ui-text-muted)">Würfe und Tore im Spielverlauf (Minuten)</p>
      <div class="flex h-28 items-end gap-1.5">
        <div v-for="s in r.timeline" :key="s.label" class="flex flex-1 flex-col items-center gap-0.5">
          <span class="tabular text-[10px] text-(--ui-text-muted)">{{ s.quote != null ? `${s.quote} %` : '' }}</span>
          <div class="relative w-full rounded-t-sm bg-(--ui-border)" :style="{ height: `${(s.shots / maxShots) * 72}px` }" :title="`${s.shots} Würfe, ${s.goals} Tore`">
            <div class="absolute inset-x-0 bottom-0 rounded-t-sm bg-(--ui-primary)" :style="{ height: `${s.shots ? (s.goals / s.shots) * 100 : 0}%` }" />
          </div>
          <span class="tabular text-[10px]">{{ s.label }}</span>
        </div>
      </div>
      <ChartLegend :items="[{ label: 'Tore', color: 'var(--ui-primary)' }, { label: 'Würfe', color: 'var(--ui-border)' }]" class="mt-1" />
    </div>

    <div v-if="r.keepers.length">
      <p class="mb-1 text-xs font-medium text-(--ui-text-muted)"><UIcon name="i-lucide-shield" class="size-3 align-[-1px]" /> Torhüter:innen {{ r.name }}</p>
      <KeeperTable :keepers="r.keepers" :total="r.keeperTotal" />
    </div>
  </div>
</template>
