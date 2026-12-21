<script setup lang="ts">
// Spielanalyse: Ergebnis, automatische Bewertung, Verlauf, Phasen, Positionen, Spieler beider Teams, Notizen
import { AiFacts, GameAnalyzer, GameInsights, GameReport, H4A, LiveReport, PositionStats, ShotStats, type AiSummary, type LiveReportModel, type Shot, type Side } from '#shared'
import { FileShare } from '~/services/FileShare'

const route = useRoute()
const id = String(route.params.id)
const gameId = String(route.params.gameId)
const { name, league, record, stats } = useTeam(id)

const game = computed(() => league.data.value?.games.find((g) => g.id === gameId) ?? null)
// Perspektive: eigene Mannschaft, sonst (Gegner gegen Gegner) die Heimmannschaft
const side = computed<Side>(() => (game.value?.guest === name.value ? 'guest' : 'home'))
const other = computed<Side>(() => (side.value === 'home' ? 'guest' : 'home'))
const involved = computed(() => !!game.value && (game.value.home === name.value || game.value.guest === name.value))

const { data: report, status, error } = useAsyncData(
  `report-${gameId}`,
  async () => (game.value?.reportId ? useH4a(record.value?.og).report(game.value.reportId, game.value.home, game.value.guest) : null),
  { watch: [game] },
)
const analysis = computed(() => (report.value && game.value ? GameAnalyzer.analyze(report.value, { home: game.value.home, guest: game.value.guest }) : null))
const insights = computed(() => (analysis.value ? GameInsights.for(analysis.value, side.value) : []))

const teams = computed(() => (game.value ? [game.value.home, game.value.guest] : []))
const { metaFor, get, save, canEdit } = usePlayers(teams)
const { access } = useTeamAccess(id)
const shown = ref<Side>('home')
watch(side, (s) => (shown.value = s), { immediate: true })
const shownTeam = computed(() => (game.value ? game.value[shown.value] : ''))
const shownMeta = computed(() => metaFor(shownTeam.value))
const positions = computed(() => (analysis.value ? PositionStats.compute(analysis.value[shown.value].players, shownMeta.value) : []))

const editing = ref<string | null>(null)
const drawerOpen = ref(false)
const editRecord = computed(() => (editing.value ? get(shownTeam.value, editing.value) : null))
function edit(n: string) {
  editing.value = n
  drawerOpen.value = true
}
const compare = computed(() => (analysis.value ? GameReport.compare(analysis.value, side.value) : []))

const repo = useTrainerRepo()

// Live-Erfassung dieses Spiels (falls vorhanden): Würfe beider Seiten + Torhüter:innen
const opponentName = computed(() => (game.value ? game.value[other.value] : ''))
const { data: liveShots } = useAsyncData(
  `live-shots-${id}-${gameId}`,
  async (): Promise<Shot[]> => {
    if (!involved.value || !opponentName.value) return []
    const charts = await repo.listShotCharts(id, opponentName.value)
    return charts.find((c) => c.gameId === gameId && !c.path)?.shots ?? []
  },
  { watch: [involved, opponentName], default: () => [] },
)
const liveRosters = computed(() => ({
  own: ShotStats.roster(stats.data.value?.teams[name.value]?.players ?? []),
  opp: ShotStats.roster(stats.data.value?.teams[opponentName.value]?.players ?? []),
}))
const liveReport = computed<LiveReportModel | null>(() => {
  const g = game.value
  if (!g || !involved.value || !liveShots.value.length) return null
  return LiveReport.build({
    shots: liveShots.value,
    own: name.value,
    opp: opponentName.value,
    ownRoster: liveRosters.value.own,
    oppRoster: liveRosters.value.opp,
    ownGoals: g[`${side.value}Goals`],
    oppGoals: g[`${other.value}Goals`],
  })
})

// PDF mit den Inhalten dieser Seite; jsPDF lädt erst beim Teilen nach
const toast = useToast()
const sharing = ref(false)
/** Datenmodell des Spielberichts (inkl. Notizen, falls erlaubt) – für PDF und KI */
async function buildModel() {
  const g = game.value!
  const note = involved.value && access.value.notes ? await repo.getGameNote(id, gameId) : null
  return GameReport.build({
    game: g,
    league: league.data.value?.name ?? '',
    own: name.value,
    analysis: analysis.value,
    spectators: report.value?.spectators ?? null,
    meta: metaFor,
    note,
    today: new Date().toLocaleDateString('sv-SE'),
  })
}

// KI-Zusammenfassung: Datenblatt aus Bericht, Live-Erfassung, Saisonschnitt und Notizen
const aiSummary = ref<AiSummary | null>(null)
async function aiFacts() {
  return AiFacts.game({ model: await buildModel(), live: liveReport.value, ownSeason: stats.data.value?.teams[name.value] ?? null })
}

async function sharePdf() {
  const g = game.value
  if (!g) return
  sharing.value = true
  try {
    const model = await buildModel()
    const { GameReportPdf } = await import('~/services/GameReportPdf')
    const result = await new FileShare(new GameReportPdf(model, liveReport.value, aiSummary.value).blob(), GameReport.fileName(model)).share(
      `${g.home} – ${g.guest}`,
      `Spielbericht ${g.home} – ${g.guest}${model.score ? ` ${model.score}` : ''}`,
    )
    if (result === 'downloaded') toast.add({ title: 'PDF heruntergeladen', color: 'success', icon: 'i-lucide-file-down' })
  } catch (e) {
    console.error(e)
    toast.add({ title: 'PDF konnte nicht erstellt werden', color: 'error' })
  } finally {
    sharing.value = false
  }
}
</script>

<template>
  <div v-if="game" class="space-y-3">
    <div class="rounded-2xl bg-(--color-court) p-4 text-white">
      <p class="text-xs text-white/70">{{ fmtDateLong(game.date) }} · {{ game.time }} Uhr · {{ game.venue.name }}, {{ game.venue.town }}</p>
      <div class="mt-3 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
        <p class="text-sm font-semibold" :class="game.home === name && 'text-bank-400'">{{ game.home }}</p>
        <p class="tabular text-3xl font-extrabold">{{ game.homeGoals }}:{{ game.guestGoals }}</p>
        <p class="text-sm font-semibold" :class="game.guest === name && 'text-bank-400'">{{ game.guest }}</p>
      </div>
      <p v-if="game.homeHalftime != null" class="tabular mt-1 text-center text-xs text-white/70">Halbzeit {{ game.homeHalftime }}:{{ game.guestHalftime }}<template v-if="report?.spectators"> · {{ report.spectators }} Zuschauer</template></p>
      <a v-if="game.reportId" :href="H4A.reportUrl(game.reportId)" target="_blank" rel="noopener" class="mt-2 block text-center text-xs text-white/70 underline">Original-Spielbericht (PDF)</a>
    </div>

    <UButton
      v-if="status !== 'pending'"
      block
      color="neutral"
      variant="outline"
      icon="i-lucide-share-2"
      label="Als PDF teilen"
      :loading="sharing"
      @click="sharePdf"
    />
    <UButton v-if="involved" block color="neutral" variant="ghost" icon="i-lucide-radio" label="Live-Erfassung" :to="`/teams/${id}/live/${gameId}`" />

    <USkeleton v-if="status === 'pending'" class="h-48 w-full rounded-2xl" />
    <UAlert v-else-if="!game.reportId" color="neutral" icon="i-lucide-file-x" title="Kein Spielbericht" description="Für dieses Spiel liegt bei handball4all (noch) kein Spielbericht vor." />
    <UAlert v-else-if="error" color="error" title="Spielbericht konnte nicht geladen werden" :description="error.message" />

    <AiSummaryCard v-if="involved && (analysis || liveReport)" v-model:summary="aiSummary" :team-id="id" kind="game" :subject="gameId" :facts="aiFacts" />

    <template v-if="analysis">
      <SectionCard :title="involved ? 'Bewertung' : `Bewertung aus Sicht ${game[side]}`">
        <InsightList :items="insights" />
      </SectionCard>

      <SectionCard v-if="analysis.hasEvents" title="Spielverlauf" :description="`${analysis.leadChanges} Führungswechsel · ${analysis.ties}× Gleichstand`">
        <ScoreFlowChart :analysis="analysis" :side="side" :own-label="game[side]" :opp-label="game[other]" />
      </SectionCard>

      <SectionCard title="Vergleich">
        <table class="tabular w-full text-sm">
          <thead class="text-xs text-(--ui-text-muted)">
            <tr><th class="py-1 text-left font-normal" /><th class="py-1 text-right font-semibold">{{ game[side] }}</th><th class="py-1 text-right font-semibold">{{ game[other] }}</th></tr>
          </thead>
          <tbody>
            <tr v-for="c in compare" :key="c.label" class="border-t border-(--ui-border)">
              <td class="py-1.5 text-(--ui-text-muted)">{{ c.label }}</td>
              <td class="py-1.5 text-right font-semibold">{{ c.own }}</td>
              <td class="py-1.5 text-right">{{ c.opp }}</td>
            </tr>
          </tbody>
        </table>
      </SectionCard>

      <SectionCard v-if="analysis.hasEvents" title="Tore nach Spielphase">
        <SegmentChart :goals-for="analysis[side].segments" :goals-against="analysis[other].segments" :for-label="game[side]" :against-label="game[other]" />
      </SectionCard>

      <SectionCard title="Spieler">
        <UTabs v-model="shown" :items="[{ label: game.home, value: 'home' }, { label: game.guest, value: 'guest' }]" :content="false" size="sm" class="mb-3" />
        <p class="mb-1 text-xs font-medium text-(--ui-text-muted)">Tore nach Position</p>
        <PositionBars :stats="positions" class="mb-4" />
        <PlayerStatsList :players="analysis[shown].players" :meta="shownMeta" :editable="canEdit" @edit="edit" />
        <p v-if="analysis[shown].officials.length" class="mt-3 text-xs text-(--ui-text-muted)">
          Offizielle: {{ analysis[shown].officials.map((o) => `${o.role}: ${o.name}`).join(' · ') }}
        </p>
      </SectionCard>
    </template>

    <SectionCard v-if="liveReport" title="Live-Erfassung" description="Ausgewertet aus den live getippten Würfen">
      <LiveReportSection :model="liveReport" :rosters="liveRosters" />
    </SectionCard>

    <SectionCard v-if="involved && access.notes" :title="access.role === 'owner' ? 'Deine Notizen' : 'Notizen des Trainerteams'">
      <GameNotes :team-id="id" :game-id="gameId" />
    </SectionCard>

    <PlayerEditDrawer v-model:open="drawerOpen" :player="editRecord" :save="save" />
  </div>
  <USkeleton v-else class="h-40 w-full rounded-2xl" />
</template>
