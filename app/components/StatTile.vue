<script setup lang="ts">
// Kennzahl-Kachel: großer Wert, Beschriftung, optionaler Zusatz
defineProps<{ label: string; value: string | number; hint?: string; icon?: string }>()
</script>

<template>
  <div class="rounded-xl bg-(--ui-bg) p-3 ring ring-(--ui-border)">
    <p class="flex items-center gap-1 text-xs text-(--ui-text-muted)">
      <UIcon v-if="icon" :name="icon" class="size-3.5" />{{ label }}
    </p>
    <p class="tabular mt-1 text-xl font-bold">{{ value }}</p>
    <p v-if="hint" class="text-xs text-(--ui-text-muted)">{{ hint }}</p>
  </div>
</template>
