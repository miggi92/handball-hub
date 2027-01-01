<script setup lang="ts">
// Leiste unter der Kopfzeile: offline / schlechtes Netz / Änderungen warten / Änderungen abgelehnt
import type { OutboxEntry } from '#shared'

const { online, status, sync, retry, discard } = useSync()
const failed = computed(() => status.value.failed)
const waiting = computed(() => status.value.pending - failed.value.length)
const open = ref(false)
const changes = (n: number) => (n === 1 ? '1 Änderung' : `${n} Änderungen`)

const KINDS: Record<string, string> = { note: 'Spielnotiz', player: 'Spielerinfo', chart: 'Wurfbild', play: 'Spielzug' }
const describe = (e: OutboxEntry) => `${KINDS[e.kind] ?? e.kind} ${e.op === 'delete' ? 'löschen' : 'speichern'}`
</script>

<template>
  <div v-if="!online || status.stale || status.pending" class="text-xs">
    <div v-if="failed.length" class="flex items-center gap-2 bg-red-600 px-3 py-1.5">
      <UIcon name="i-lucide-triangle-alert" class="size-4 shrink-0" />
      <span class="flex-1">{{ changes(failed.length) }} nicht übernommen</span>
      <button type="button" class="underline" @click="open = true">Details</button>
    </div>
    <div v-if="!online || status.stale || waiting > 0" class="flex items-center gap-2 bg-amber-500 px-3 py-1.5 text-amber-950">
      <UIcon :name="!online ? 'i-lucide-wifi-off' : status.syncing ? 'i-lucide-loader-circle' : 'i-lucide-cloud-upload'" class="size-4 shrink-0" :class="status.syncing && 'animate-spin'" />
      <span class="flex-1">
        <template v-if="!online">Offline – zuletzt geladener Stand</template>
        <template v-else-if="status.syncing">Änderungen werden übertragen …</template>
        <template v-else-if="status.stale">Schlechtes Netz – zuletzt geladener Stand</template>
        <template v-else>Änderungen warten auf Übertragung</template>
        <template v-if="waiting > 0"> · {{ changes(waiting) }} gespeichert, {{ online ? 'folgt' : 'wird übertragen, sobald Netz da ist' }}</template>
      </span>
      <button v-if="online && waiting > 0 && !status.syncing" type="button" class="underline" @click="sync()">Jetzt senden</button>
    </div>

    <UModal v-model:open="open" title="Nicht übernommene Änderungen" description="Der Server hat diese Änderungen abgelehnt, z. B. weil die Rechte fehlen oder der Datensatz gelöscht wurde.">
      <template #body>
        <ul class="divide-y divide-(--ui-border) text-sm">
          <li v-for="e in failed" :key="`${e.kind}-${e.key}`" class="space-y-1 py-2">
            <p class="font-medium">{{ describe(e) }}</p>
            <p class="text-xs text-(--ui-text-muted)">{{ e.error }}</p>
            <div class="flex gap-2">
              <UButton size="xs" variant="soft" icon="i-lucide-refresh-cw" @click="retry(e)">Erneut versuchen</UButton>
              <UButton size="xs" variant="ghost" color="error" icon="i-lucide-trash-2" @click="discard(e)">Verwerfen</UButton>
            </div>
          </li>
        </ul>
        <p v-if="!failed.length" class="text-sm">Alles erledigt.</p>
      </template>
    </UModal>
  </div>
</template>
