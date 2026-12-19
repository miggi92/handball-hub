<script setup lang="ts">
/** Hinweis bzw. Button zum Installieren der App; `compact` = kleine Leiste auf der Startseite */
const props = defineProps<{ compact?: boolean }>()
const { state, install } = useInstall()
const toast = useToast()
const KEY = 'trainerbank-install-dismissed'
const dismissed = ref(localStorage.getItem(KEY) === '1')
watch(dismissed, (v) => localStorage.setItem(KEY, v ? '1' : '0'))

async function onInstall() {
  if (await install()) toast.add({ title: 'Trainerbank ist installiert', color: 'success' })
}
</script>

<template>
  <div v-if="props.compact">
    <div v-if="state === 'available' && !dismissed" class="flex items-center gap-3 rounded-2xl bg-(--ui-bg) p-3 ring ring-(--ui-border)">
      <AppLogo :size="36" />
      <p class="min-w-0 flex-1 text-sm">Trainerbank als App auf dem Startbildschirm</p>
      <UButton size="sm" icon="i-lucide-download" @click="onInstall">Installieren</UButton>
      <UButton size="sm" color="neutral" variant="ghost" icon="i-lucide-x" aria-label="Ausblenden" @click="dismissed = true" />
    </div>
  </div>
  <SectionCard v-else title="Als App installieren">
    <p v-if="state === 'installed'" class="flex items-center gap-2 text-sm">
      <UIcon name="i-lucide-circle-check" class="size-5 text-(--ui-success)" /> Läuft als installierte App.
    </p>
    <div v-else-if="state === 'available'" class="space-y-2">
      <p class="text-sm text-(--ui-text-muted)">Eigenes Symbol auf dem Startbildschirm, Vollbild ohne Browserleiste.</p>
      <UButton icon="i-lucide-download" @click="onInstall">App installieren</UButton>
    </div>
    <p v-else-if="state === 'ios'" class="text-sm text-(--ui-text-muted)">
      In Safari: Teilen <UIcon name="i-lucide-share" class="inline size-4 align-text-bottom" /> → „Zum Home-Bildschirm“.
    </p>
    <p v-else class="text-sm text-(--ui-text-muted)">
      Android (Chrome): Menü <UIcon name="i-lucide-ellipsis-vertical" class="inline size-4 align-text-bottom" /> → „App installieren“ bzw.
      „Zum Startbildschirm hinzufügen“. Am Computer (Chrome/Edge): Symbol rechts in der Adressleiste.
    </p>
  </SectionCard>
</template>
