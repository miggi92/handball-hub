<script setup lang="ts">
// Assistent: Verband → Bezirk → Liga → Mannschaft
import { parseTeam, type LeagueInfo } from '#shared'

const appConfig = useAppConfig()
const repo = useTrainerRepo()
const toast = useToast()
const verbaende = appConfig.trainerbank.verbaende
const og = ref<number>(verbaende[0]?.id ?? 216)
const api = computed(() => useH4a(og.value))

const { data: orgs } = await useAsyncData(() => `orgs-${og.value}`, () => api.value.orgs(), { watch: [og], default: () => [] })
const district = ref<number | undefined>()
const districtItems = computed(() =>
  orgs.value.map((o) => ({ label: o.id === og.value ? `${o.name} (Verbandsligen)` : o.name, value: o.id })),
)

const { data: leagues, status: leaguesStatus } = useAsyncData(
  () => `leagues-${og.value}-${district.value}`,
  async () => (district.value ? api.value.leagues(district.value) : []),
  { watch: [district], default: () => [] as LeagueInfo[] },
)
const leagueId = ref<number | undefined>()
const leagueItems = computed(() => leagues.value.map((l) => ({ label: l.name, description: l.short, value: l.id })))
watch(district, () => (leagueId.value = undefined))

const { data: league, status: leagueStatus } = useAsyncData(
  () => `league-${og.value}-${leagueId.value}`,
  async () => (leagueId.value ? api.value.league(leagueId.value) : null),
  { watch: [leagueId] },
)
const teamName = ref<string | undefined>()
watch(leagueId, () => (teamName.value = undefined))

const saving = ref(false)
async function save() {
  const l = league.value
  const name = teamName.value
  if (!l || !name) return
  saving.value = true
  try {
    const season = /(\d{4}\/\d{4})/.exec(l.headline)?.[1] ?? null
    const t = await repo.addTeam({
      og: og.value,
      leagueId: l.id,
      leagueShort: l.short,
      leagueName: l.name,
      teamName: name,
      club: parseTeam(name).club,
      season,
    })
    await refreshNuxtData('my-teams')
    navigateTo(`/teams/${t.id}`)
  } catch (e) {
    toast.add({ title: 'Konnte nicht gespeichert werden', description: (e as Error).message, color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <div>
    <AppHeader title="Mannschaft hinzufügen" back="/" />
    <main class="mx-auto max-w-2xl space-y-4 p-3">
      <SectionCard>
        <div class="space-y-4">
          <UFormField v-if="verbaende.length > 1" label="Verband">
            <USelect v-model="og" :items="verbaende.map((v) => ({ label: v.name, value: v.id }))" class="w-full" />
          </UFormField>
          <UFormField label="1. Bezirk" description="Für Verbandsligen (Oberliga, BWOL …) den Verband wählen">
            <USelectMenu v-model="district" :items="districtItems" value-key="value" placeholder="Bezirk wählen" class="w-full" :search-input="{ placeholder: 'Suchen …', autofocus: false }" />
          </UFormField>
          <UFormField v-if="district" label="2. Liga">
            <USelectMenu
              v-model="leagueId"
              :items="leagueItems"
              value-key="value"
              :loading="leaguesStatus === 'pending'"
              placeholder="Liga wählen"
              class="w-full"
              :filter-fields="['label', 'description']"
              :search-input="{ placeholder: 'z. B. Frauen, wB, BOL …', autofocus: false }"
            />
          </UFormField>
        </div>
      </SectionCard>

      <SectionCard v-if="leagueId" title="3. Deine Mannschaft">
        <USkeleton v-if="leagueStatus === 'pending'" class="h-40 w-full" />
        <URadioGroup
          v-else-if="league"
          v-model="teamName"
          :items="league.teams.map((t) => ({ label: t, value: t }))"
          variant="table"
        />
      </SectionCard>

      <UButton block size="xl" :disabled="!teamName" :loading="saving" icon="i-lucide-check" @click="save">
        {{ teamName ? `${teamName} hinzufügen` : 'Mannschaft wählen' }}
      </UButton>
    </main>
  </div>
</template>
