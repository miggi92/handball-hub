<script setup lang="ts">
// Live-Erfassung während des Spiels: Würfe beider Mannschaften mit Spielzeit antippen, daneben der h4a-Liveticker.
// Ablauf je Wurf: Position im Feld (oder 7m) -> Ziel im Tor (oder „Ohne Ziel") -> Ergebnis. Gespeichert wird automatisch.
import type { Game } from '#shared'

const route = useRoute()
const id = String(route.params.id)
const gameId = String(route.params.gameId)
const { name, league, record, stats, season } = useTeam(id)
const game = computed<Game | null>(() => league.data.value?.games.find((g) => g.id === gameId) ?? null)
const home = computed(() => game.value?.home === name.value)
const opponent = computed(() => (game.value ? (home.value ? game.value.guest : game.value.home) : ''))
</script>

<template>
  <LiveCapture v-if="game && record" :team-id="id" :game="game" :own="name" :opponent="opponent" :og="record.og" :league-id="record.leagueId"
    :own-players="season?.players ?? []" :opp-players="stats.data.value?.teams[opponent]?.players ?? []" />
  <USkeleton v-else class="h-40 w-full rounded-2xl" />
</template>
