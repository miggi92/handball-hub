<script setup lang="ts">
import { POSITIONS, type PlayerMeta } from '#shared'
defineProps<{ meta?: PlayerMeta | null }>()
</script>

<template>
  <span v-if="meta" class="inline-flex flex-wrap gap-1 align-middle">
    <UBadge v-if="meta.position" size="sm" color="neutral" variant="subtle" :title="POSITIONS[meta.position]">
      {{ meta.position }}<template v-if="meta.secondPosition">/{{ meta.secondPosition }}</template>
    </UBadge>
    <UBadge v-if="meta.u21" size="sm" color="info" variant="subtle">U21</UBadge>
    <UBadge v-if="meta.youth" size="sm" color="secondary" variant="subtle">Jugend</UBadge>
    <UBadge v-if="meta.birthYear" size="sm" color="neutral" variant="outline">{{ String(meta.birthYear).slice(2) }}er</UBadge>
    <UBadge v-if="meta.throwingHand === 'links'" size="sm" color="neutral" variant="outline">Linkshand</UBadge>
  </span>
</template>
