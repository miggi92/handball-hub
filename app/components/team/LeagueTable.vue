<script setup lang="ts">
import type { TableRow } from '#shared'
defineProps<{ rows: TableRow[]; highlight?: string; linkTo?: (short: string) => string | undefined }>()
</script>

<template>
  <div class="-mx-1 overflow-x-auto">
    <table class="tabular w-full text-sm">
      <thead class="text-xs text-(--ui-text-muted)">
        <tr>
          <th class="px-1 py-1 text-left">#</th>
          <th class="px-1 py-1 text-left">Mannschaft</th>
          <th class="px-1 py-1 text-right">Sp</th>
          <th class="px-1 py-1 text-right">Tore</th>
          <th class="px-1 py-1 text-right">Diff</th>
          <th class="px-1 py-1 text-right">Pkt</th>
        </tr>
      </thead>
      <tbody>
        <tr v-for="r in rows" :key="r.teamId" class="border-t border-(--ui-border)" :class="r.short === highlight && 'bg-bank-50 font-semibold dark:bg-bank-950/40'">
          <td class="px-1 py-2">{{ r.rank }}</td>
          <td class="max-w-0 truncate px-1 py-2">
            <NuxtLink v-if="r.short && linkTo?.(r.short)" :to="linkTo(r.short)" class="underline decoration-(--ui-border-accented) underline-offset-2">{{ r.team }}</NuxtLink>
            <span v-else>{{ r.team }}</span>
          </td>
          <td class="px-1 py-2 text-right">{{ r.played }}</td>
          <td class="px-1 py-2 text-right whitespace-nowrap">{{ r.goalsFor }}:{{ r.goalsAgainst }}</td>
          <td class="px-1 py-2 text-right">{{ signed(r.goalsFor - r.goalsAgainst) }}</td>
          <td class="px-1 py-2 text-right font-semibold whitespace-nowrap">{{ r.pointsPlus }}:{{ r.pointsMinus }}</td>
        </tr>
      </tbody>
    </table>
  </div>
</template>
