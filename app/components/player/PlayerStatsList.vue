<script setup lang="ts">
// Spielerliste mit Toren, 7m, Strafen. Antippen öffnet die Bearbeitung der Spielerinfos.
import type { PlayerLine, PlayerMeta, SeasonPlayer } from '#shared'

type Row = PlayerLine & Partial<Pick<SeasonPlayer, 'games' | 'recent'>>
const props = withDefaults(defineProps<{ players: Row[]; meta: Map<string, PlayerMeta>; season?: boolean; editable?: boolean }>(), { editable: true })
const emit = defineEmits<{ edit: [name: string] }>()

const sort = ref<'goals' | 'sevenM' | 'penalties' | 'name'>('goals')
const sorted = computed(() => {
  const list = [...props.players]
  const by = {
    goals: (a: Row, b: Row) => b.goals - a.goals,
    sevenM: (a: Row, b: Row) => b.sevenMGoals - a.sevenMGoals || b.sevenMAttempts - a.sevenMAttempts,
    penalties: (a: Row, b: Row) => b.twoMin + b.disq * 3 - (a.twoMin + a.disq * 3),
    name: (a: Row, b: Row) => a.name.localeCompare(b.name, 'de'),
  }[sort.value]
  return list.sort((a, b) => by(a, b) || a.name.localeCompare(b.name, 'de'))
})
const sortItems = [
  { label: 'Tore', value: 'goals' },
  { label: '7m', value: 'sevenM' },
  { label: 'Strafen', value: 'penalties' },
  { label: 'Name', value: 'name' },
]
</script>

<template>
  <div>
    <div class="mb-2 flex items-center justify-between gap-2">
      <p class="text-xs text-(--ui-text-muted)">{{ editable ? 'Antippen, um Position, Jahrgang usw. zu ergänzen' : '' }}</p>
      <USelect v-model="sort" :items="sortItems" size="xs" class="w-28" />
    </div>
    <ul class="divide-y divide-(--ui-border)">
      <li v-for="p in sorted" :key="p.key">
        <button type="button" class="flex w-full items-center gap-3 py-2 text-left active:bg-(--ui-bg-elevated)" @click="editable && emit('edit', p.name)">
          <span class="tabular w-7 shrink-0 text-center text-sm font-semibold text-(--ui-text-muted)">{{ p.nr }}</span>
          <span class="min-w-0 flex-1">
            <span class="block truncate text-sm font-medium">{{ p.name }}</span>
            <span class="flex flex-wrap items-center gap-x-2 text-xs text-(--ui-text-muted)">
              <PlayerBadges :meta="meta.get(p.key)" />
              <span v-if="p.sevenMAttempts">7m {{ p.sevenMGoals }}/{{ p.sevenMAttempts }}</span>
              <span v-if="p.twoMin">{{ p.twoMin }}× 2'</span>
              <span v-if="p.warnings">{{ p.warnings }}× gelb</span>
              <span v-if="p.disq" class="text-error">{{ p.disq }}× rot</span>
            </span>
          </span>
          <span class="tabular shrink-0 text-right">
            <span class="block text-lg leading-tight font-bold">{{ p.goals }}</span>
            <span v-if="season && p.games" class="block text-[10px] text-(--ui-text-muted)">{{ perGame(p.goals, p.games) }}/Sp · {{ p.games }} Sp</span>
            <span v-if="season && p.recent?.some((g) => g != null)" class="block text-[10px] text-(--ui-text-muted)" :title="'Tore in den letzten Spielen (älteste zuerst)'">Form {{ p.recent.map((g) => (g == null ? '–' : g)).join('·') }}</span>
          </span>
        </button>
      </li>
    </ul>
    <p v-if="!players.length" class="py-4 text-center text-sm text-(--ui-text-muted)">Noch keine Spielberichte.</p>
  </div>
</template>
