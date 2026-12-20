<script setup lang="ts">
// Kopfzeile jeder Seite: Zurück-Pfeil oder Logo, Titel, optionale Aktionen rechts
defineProps<{ title?: string; subtitle?: string; back?: string }>()
</script>

<template>
  <header class="safe-top sticky top-0 z-20 bg-(--color-court) text-white shadow-sm">
    <div class="mx-auto flex h-14 max-w-2xl items-center gap-2 px-3">
      <UButton v-if="back" :to="back" icon="i-lucide-chevron-left" color="neutral" variant="ghost" class="text-white hover:bg-white/10" aria-label="Zurück" />
      <NuxtLink v-else to="/" aria-label="Start"><AppLogo :size="30" /></NuxtLink>
      <div class="min-w-0 flex-1">
        <p class="truncate font-semibold leading-tight">{{ title ?? 'Trainerbank' }}</p>
        <p v-if="subtitle" class="truncate text-xs text-white/70">{{ subtitle }}</p>
      </div>
      <slot name="actions" />
    </div>
    <OfflineStatus />
    <slot name="bottom" />
  </header>
</template>
