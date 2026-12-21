<script setup lang="ts">
// KI-Zusammenfassung (Spiel oder Gegner): gespeicherte anzeigen, auf Knopfdruck neu erstellen.
// facts() baut das Datenblatt erst beim Erstellen (Notizen werden dafür geladen).
import type { AiSummary, AiSummaryKind } from '#shared'

const props = defineProps<{ teamId: string; kind: AiSummaryKind; subject: string; facts: () => Promise<string>; title?: string }>()
const summary = defineModel<AiSummary | null>('summary', { default: null })

const repo = useTrainerRepo()
const toast = useToast()
const { access } = useTeamAccess(() => props.teamId)
const { data: status } = useAsyncData('ai-status', () => $fetch<{ summaries: boolean }>('/api/ai/status').catch(() => ({ summaries: false })), {
  default: () => ({ summaries: false }),
})
const allowed = computed(() => access.value.notes)

const key = computed(() => `ai-${props.teamId}-${props.kind}-${props.subject}`)
const { data: stored, status: loadStatus } = useAsyncData(key, () => (allowed.value && props.subject ? repo.getAiSummary(props.teamId, props.kind, props.subject).catch(() => null) : Promise.resolve(null)), {
  watch: [key, allowed],
})
watch(stored, (s) => (summary.value = s ?? null), { immediate: true })

const busy = ref(false)
async function generate() {
  busy.value = true
  try {
    const facts = await props.facts()
    const result = await $fetch<AiSummary>('/api/ai/summary', { method: 'POST', body: { kind: props.kind, facts } })
    summary.value = result
    stored.value = result
    await repo.saveAiSummary(props.teamId, props.subject, result).catch((e) => {
      console.error(e)
      toast.add({ title: 'Zusammenfassung erstellt, aber nicht gespeichert', description: (e as Error).message, color: 'warning' })
    })
  } catch (e) {
    const err = e as { statusMessage?: string; data?: { statusMessage?: string }; message?: string }
    toast.add({ title: 'KI-Zusammenfassung fehlgeschlagen', description: err.data?.statusMessage ?? err.statusMessage ?? err.message, color: 'error' })
  } finally {
    busy.value = false
  }
}
const created = computed(() => (summary.value ? new Date(summary.value.createdAt).toLocaleString('de-DE', { dateStyle: 'short', timeStyle: 'short' }) : ''))
const label = computed(() => (props.kind === 'game' ? 'Spiel-Zusammenfassung' : 'Scouting-Bericht'))
</script>

<template>
  <SectionCard v-if="allowed && (status.summaries || summary)" :title="title ?? `KI-${label}`">
    <template v-if="summary">
      <p class="font-semibold">{{ summary.headline }}</p>
      <p class="mt-1 text-sm leading-relaxed">{{ summary.text }}</p>
      <div v-for="sec in summary.sections" :key="sec.title" class="mt-3">
        <p class="text-xs font-medium text-(--ui-text-muted)">{{ sec.title }}</p>
        <ul class="mt-1 list-disc space-y-0.5 pl-5 text-sm">
          <li v-for="(item, i) in sec.items" :key="i">{{ item }}</li>
        </ul>
      </div>
      <p class="mt-3 text-xs text-(--ui-text-muted)"><UIcon name="i-lucide-sparkles" class="size-3 align-[-1px]" /> KI-generiert aus euren Zahlen und Notizen am {{ created }} – bitte prüfen.</p>
    </template>
    <p v-else-if="loadStatus !== 'pending'" class="text-sm text-(--ui-text-muted)">
      Die KI fasst eure Zahlen, Wurfbilder und Notizen in einem kurzen Text zusammen{{ kind === 'opponent' ? ' – mit Matchplan fürs nächste Spiel' : ' – mit Trainingsschwerpunkten' }}.
    </p>
    <UButton
      v-if="status.summaries"
      class="mt-3"
      block
      :variant="summary ? 'ghost' : 'soft'"
      color="primary"
      icon="i-lucide-sparkles"
      :loading="busy"
      :label="busy ? 'KI schreibt … (bis zu 1 Minute)' : summary ? 'Neu erstellen' : `${label} erstellen`"
      @click="generate"
    />
  </SectionCard>
</template>
