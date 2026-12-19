<script setup lang="ts">
defineProps<{ items: { label: string; color: string }[] }>()
</script>

<template>
  <div class="flex flex-wrap gap-x-4 gap-y-1 text-xs text-(--ui-text-muted)">
    <span v-for="i in items" :key="i.label" class="inline-flex items-center gap-1.5">
      <span class="inline-block size-2.5 rounded-sm" :style="{ background: i.color }" />{{ i.label }}
    </span>
  </div>
</template>
