<script setup lang="ts">
const model = defineModel<number | null>({ default: null })
</script>

<template>
  <div class="flex gap-1" role="radiogroup" aria-label="Bewertung">
    <button v-for="n in 5" :key="n" type="button" role="radio" :aria-checked="model === n" :aria-label="`${n} von 5`" class="p-1" @click="model = model === n ? null : n">
      <UIcon name="i-lucide-star" class="size-7" :class="model && n <= model ? 'text-bank-500 [&>path]:fill-current' : 'text-(--ui-text-dimmed)'" />
    </button>
  </div>
</template>
