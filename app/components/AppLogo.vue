<script setup lang="ts">
withDefaults(defineProps<{ size?: number; wordmark?: boolean; light?: boolean }>(), { size: 32, wordmark: false, light: false })
</script>

<template>
  <span class="inline-flex items-center gap-2">
    <img src="/icon.svg" :width="size" :height="size" alt="" class="rounded-[22%]">
    <span v-if="wordmark" class="font-extrabold tracking-tight" :class="light ? 'text-white' : 'text-(--color-court) dark:text-white'" :style="{ fontSize: `${size * 0.6}px` }">
      Trainer<span class="text-bank-500">bank</span>
    </span>
  </span>
</template>
