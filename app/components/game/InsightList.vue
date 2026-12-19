<script setup lang="ts">
import type { Insight } from '#shared'
defineProps<{ items: Insight[] }>()
const icon = { good: 'i-lucide-circle-check', bad: 'i-lucide-circle-alert', neutral: 'i-lucide-circle-dot' }
const color = { good: 'text-success', bad: 'text-error', neutral: 'text-(--ui-text-muted)' }
</script>

<template>
  <ul class="space-y-2">
    <li v-for="(i, n) in items" :key="n" class="flex items-start gap-2 text-sm">
      <UIcon :name="icon[i.tone]" class="mt-0.5 size-4 shrink-0" :class="color[i.tone]" />
      <span>{{ i.text }}</span>
    </li>
  </ul>
</template>
