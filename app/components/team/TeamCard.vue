<script setup lang="ts">
// Kachel auf der Startseite: Tabellenplatz, nächstes Spiel, letztes Ergebnis
import { TEAM_ROLES } from '#shared'
import type { TeamRecord } from '~/repositories/TrainerRepository'

const props = defineProps<{ team: TeamRecord }>()
const { tableRow, upcoming, played, league } = useTeam(() => props.team.id)
const next = computed(() => upcoming.value[0] ?? null)
const last = computed(() => played.value.at(-1) ?? null)
const opponentOf = (g: { home: string; guest: string }) => (g.home === props.team.teamName ? g.guest : g.home)
</script>

<template>
  <NuxtLink :to="`/teams/${team.id}`" class="block rounded-2xl bg-(--ui-bg) p-4 ring ring-(--ui-border) active:scale-[.99]">
    <div class="flex items-start gap-3">
      <div class="flex size-11 shrink-0 items-center justify-center rounded-xl bg-(--color-court) text-lg font-bold text-white">
        {{ tableRow?.rank ?? '–' }}<span class="text-xs">.</span>
      </div>
      <div class="min-w-0 flex-1">
        <p class="flex items-center gap-1.5 font-semibold">
          <span class="truncate">{{ team.teamName }}</span>
          <UBadge v-if="team.role !== 'owner'" size="sm" color="neutral" variant="soft" class="shrink-0">{{ TEAM_ROLES[team.role] }}</UBadge>
        </p>
        <p class="truncate text-xs text-(--ui-text-muted)">{{ team.leagueName }} · {{ team.leagueShort }}</p>
        <p v-if="tableRow" class="tabular text-xs text-(--ui-text-muted)">{{ tableRow.pointsPlus }}:{{ tableRow.pointsMinus }} Punkte · {{ tableRow.goalsFor }}:{{ tableRow.goalsAgainst }} Tore</p>
      </div>
      <UIcon name="i-lucide-chevron-right" class="mt-3 size-5 text-(--ui-text-dimmed)" />
    </div>
    <USkeleton v-if="league.status.value === 'pending'" class="mt-3 h-10 w-full" />
    <div v-else class="mt-3 grid grid-cols-2 gap-2 text-xs">
      <div v-if="next" class="rounded-lg bg-(--ui-bg-elevated) p-2">
        <p class="text-(--ui-text-muted)">Nächstes Spiel</p>
        <p class="truncate font-medium">{{ next.home === team.teamName ? 'vs' : '@' }} {{ opponentOf(next) }}</p>
        <p class="text-(--ui-text-muted)">{{ fmtDate(next.date) }}, {{ next.time }}</p>
      </div>
      <div v-if="last" class="rounded-lg bg-(--ui-bg-elevated) p-2">
        <p class="text-(--ui-text-muted)">Letztes Spiel</p>
        <p class="truncate font-medium">{{ last.home === team.teamName ? 'vs' : '@' }} {{ opponentOf(last) }}</p>
        <p class="tabular font-semibold">{{ last.homeGoals }}:{{ last.guestGoals }}</p>
      </div>
    </div>
  </NuxtLink>
</template>
