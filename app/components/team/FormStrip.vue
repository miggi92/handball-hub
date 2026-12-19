<script setup lang="ts">
// Letzte Ergebnisse als S/U/N-Kürzel (Farbe + Buchstabe, nie nur Farbe)
import type { TeamGameRow } from '#shared'
defineProps<{ rows: Pick<TeamGameRow, 'result' | 'goalsFor' | 'goalsAgainst' | 'opponent'>[] }>()
</script>

<template>
  <div class="flex gap-1">
    <UBadge
      v-for="(r, i) in rows"
      :key="i"
      :color="resultColor(r.result)"
      variant="soft"
      class="w-7 justify-center font-bold"
      :title="`${r.goalsFor}:${r.goalsAgainst} gegen ${r.opponent}`"
    >
      {{ r.result }}
    </UBadge>
  </div>
</template>
