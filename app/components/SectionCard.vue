<script setup lang="ts">
defineProps<{ title?: string; description?: string }>()
</script>

<template>
  <section class="rounded-2xl bg-(--ui-bg) p-4 ring ring-(--ui-border)">
    <div v-if="title || $slots.actions" class="mb-3 flex items-start justify-between gap-2">
      <div>
        <h2 class="font-semibold">{{ title }}</h2>
        <p v-if="description" class="text-xs text-(--ui-text-muted)">{{ description }}</p>
      </div>
      <slot name="actions" />
    </div>
    <slot />
  </section>
</template>
