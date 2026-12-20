<script setup lang="ts">
import { SHOT_RESULTS, type ShotResult } from '#shared'
const items = Object.entries(SHOT_RESULTS) as [ShotResult, string][]
</script>

<template>
  <div class="flex flex-wrap gap-x-3 gap-y-1 text-xs text-(--ui-text-muted)">
    <span v-for="[k, label] in items" :key="k" class="inline-flex items-center gap-1">
      <span class="size-2.5 rounded-full" :style="{ background: SHOT_COLORS[k] }" />{{ label }}
    </span>
    <span>· ○ Tor, × kein Tor, • offen</span>
  </div>
</template>
