<script setup lang="ts">
import type { NotificationKind } from '#shared'

const demo = useRuntimeConfig().public.demo
const { support, configured, permission, enabled, prefs, busy, load, enable, disable, setPref, test } = usePush()
const toast = useToast()
onMounted(() => load().catch(() => {}))

const kinds: { key: NotificationKind; label: string; hint: string }[] = [
  { key: 'results', label: 'Ergebnis & Spielbericht', hint: 'Sobald Ergebnis oder Bericht online sind' },
  { key: 'changes', label: 'Spielverlegungen', hint: 'Datum, Anpfiff oder Halle geändert' },
  { key: 'reminders', label: 'Erinnerung am Vortag', hint: 'Ab 17 Uhr, mit Halle' },
]

async function attempt(fn: () => Promise<unknown>, success?: string) {
  try {
    await fn()
    if (success) toast.add({ title: success, color: 'success' })
  } catch (e) {
    toast.add({ title: 'Das hat nicht geklappt', description: (e as Error).message, color: 'error' })
  }
}

const toggle = (on: boolean) => attempt(on ? enable : disable, on ? 'Benachrichtigungen an' : 'Benachrichtigungen aus')

function sendTest() {
  return attempt(async () => {
    const r = await test()
    if (r.sent) return toast.add({ title: `Test an ${r.sent} Gerät(e) geschickt`, color: 'success' })
    const failed = r.results.find((x) => x.result !== 'sent')
    toast.add({
      title: r.devices ? 'Push-Dienst hat abgelehnt' : 'Kein Gerät gespeichert',
      description: failed ? `${failed.service}: HTTP ${failed.status ?? '?'} ${failed.detail ?? ''}`.trim() : 'Schalte die Benachrichtigungen aus und wieder an.',
      color: 'error',
      duration: 15000,
    })
  })
}
</script>

<template>
  <SectionCard title="Benachrichtigungen">
    <p v-if="!configured" class="text-sm text-(--ui-text-muted)">
      {{ demo ? 'Im Demo-Modus gibt es keine Benachrichtigungen – dafür brauchst du einen Account.' : 'Push ist auf dem Server noch nicht eingerichtet.' }}
    </p>
    <UAlert
      v-else-if="support === 'ios-install'"
      color="info"
      variant="soft"
      icon="i-lucide-smartphone"
      title="Erst zum Home-Bildschirm hinzufügen"
      description="Auf dem iPhone gibt es Benachrichtigungen nur für installierte Web-Apps (ab iOS 16.4): Teilen → „Zum Home-Bildschirm“, dann die App von dort öffnen."
    />
    <p v-else-if="support === 'unsupported'" class="text-sm text-(--ui-text-muted)">Dieser Browser unterstützt keine Push-Benachrichtigungen.</p>
    <div v-else class="space-y-3">
      <UAlert
        v-if="permission === 'denied'"
        color="warning"
        variant="soft"
        icon="i-lucide-bell-off"
        title="Im Browser blockiert"
        description="Erlaube Benachrichtigungen für diese Seite in den Browser- bzw. System-Einstellungen."
      />
      <USwitch
        :model-value="enabled"
        :loading="busy"
        :disabled="busy || permission === 'denied'"
        label="Auf diesem Gerät benachrichtigen"
        description="Für alle deine Mannschaften"
        @update:model-value="toggle"
      />
      <div v-if="enabled" class="space-y-3 border-t border-(--ui-border) pt-3">
        <USwitch
          v-for="k in kinds"
          :key="k.key"
          :model-value="prefs[k.key]"
          :disabled="busy"
          :label="k.label"
          :description="k.hint"
          size="sm"
          @update:model-value="(v: boolean) => attempt(() => setPref(k.key, v))"
        />
        <UButton size="sm" variant="soft" icon="i-lucide-bell-ring" :loading="busy" @click="sendTest">Test schicken</UButton>
      </div>
    </div>
  </SectionCard>
</template>
