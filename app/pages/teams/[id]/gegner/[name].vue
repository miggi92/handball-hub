<script setup lang="ts">
// Gegneranalyse: nächstes Duell (wann/wo), direkter Vergleich, Saison-Auswertung inkl. Spielerliste
import { AiFacts, GoalkeeperStats, LeagueRanks, OpponentReport, ShotStats, isPlayed, type AiSummary } from '#shared'
import { FileShare } from '~/services/FileShare'

const route = useRoute()
const id = String(route.params.id)
const opponent = computed(() => decodeURIComponent(String(route.params.name)))
const { name, league, stats, season: ownSeason } = useTeam(id)

const season = computed(() => stats.data.value?.teams[opponent.value] ?? null)
const table = computed(() => league.data.value?.table.find((r) => r.short === opponent.value) ?? null)
const duels = computed(() =>
  (league.data.value?.games ?? []).filter(
    (g) => (g.home === name.value && g.guest === opponent.value) || (g.home === opponent.value && g.guest === name.value),
  ),
)
const nextDuel = computed(() => duels.value.find((g) => !isPlayed(g)) ?? null)
const pastDuels = computed(() => duels.value.filter(isPlayed))
const { metaFor } = usePlayers(() => [opponent.value])
const shotCharts = useShotCharts(id, opponent)
const toast = useToast()

// Gegnerische Torhüter:innen aus unseren live erfassten Würfen
const oppRoster = computed(() => ShotStats.roster(season.value?.players ?? []))
const oppKeeperTotal = computed(() => GoalkeeperStats.all(shotCharts.ownShots.value))
const oppKeepers = computed(() => GoalkeeperStats.byKeeper(shotCharts.ownShots.value).map((k) => ({ ...k, name: k.nr ? (oppRoster.value.get(k.nr) ?? null) : null })))

function buildModel() {
  return OpponentReport.build({
    own: name.value,
    opponent: opponent.value,
    league: league.data.value!.name,
    ownSeason: ownSeason.value,
    oppSeason: season.value!,
    table: table.value,
    games: league.data.value!.games,
    meta: metaFor(opponent.value),
    today: new Date().toLocaleDateString('sv-SE'),
  })
}

// KI-Scouting: Datenblatt aus Saison, Liga-Vergleich, Wurfbildern, Torhüter:innen und Notizen zu früheren Duellen
const repo = useTrainerRepo()
const aiSummary = ref<AiSummary | null>(null)
async function aiFacts() {
  const duelNotes = await Promise.all(
    pastDuels.value.map(async (g) => {
      const n = await repo.getGameNote(id, g.id).catch(() => null)
      return { date: g.date, score: `${g.home} – ${g.guest} ${g.homeGoals}:${g.guestGoals}`, rating: n?.rating ?? null, notes: n?.notes?.trim() || null }
    }),
  )
  return AiFacts.opponent({
    model: buildModel(),
    ranks: stats.data.value ? LeagueRanks.of(opponent.value, stats.data.value.teams) : [],
    oppSeason: season.value,
    shooters: ShotStats.byPlayer(shotCharts.allShots.value).map((p) => ({ ...p, name: oppRoster.value.get(p.nr) ?? null })),
    keepers: oppKeepers.value,
    duelNotes,
  })
}

// PDF wird erst beim Teilen gebaut; jsPDF lädt nur dann nach
const sharing = ref(false)
async function sharePdf() {
  if (!season.value || !league.data.value) return
  sharing.value = true
  try {
    const model = buildModel()
    const [{ OpponentReportPdf }, images] = await Promise.all([import('~/services/OpponentReportPdf'), shotCharts.reportImages(league.data.value.games)])
    const pdf = new OpponentReportPdf(model, { images, shots: shotCharts.allShots.value, ownShots: shotCharts.ownShots.value, summary: aiSummary.value, roster: ShotStats.roster(season.value.players) })
    const result = await new FileShare(pdf.blob(), OpponentReport.fileName(model)).share(
      `Gegneranalyse ${opponent.value}`,
      `Gegneranalyse ${opponent.value} – ${league.data.value.name}`,
    )
    if (result === 'downloaded') toast.add({ title: 'PDF heruntergeladen', color: 'success', icon: 'i-lucide-file-down' })
  } catch (e) {
    console.error(e)
    toast.add({ title: 'PDF konnte nicht erstellt werden', color: 'error' })
  } finally {
    sharing.value = false
  }
}

// aus der Erinnerung am Vorabend („Gegner-PDF“): Teilen hervorheben – das Teilen selbst braucht einen Fingertipp
const fromReminder = computed(() => route.query.pdf === '1')
const reminderTitle = computed(() => {
  const d = nextDuel.value ? daysUntil(nextDuel.value.date) : null
  return d === 0 ? 'Spiel heute' : d === 1 ? 'Spiel morgen' : 'Nächstes Spiel'
})

const opponentNext = computed(() => (league.data.value?.games ?? []).filter((g) => !isPlayed(g) && (g.home === opponent.value || g.guest === opponent.value)).slice(0, 3))
</script>

<template>
  <div class="space-y-3">
    <div class="flex items-center gap-3">
      <div class="flex size-12 items-center justify-center rounded-xl bg-(--ui-bg) text-xl font-bold ring ring-(--ui-border)">{{ table?.rank ?? '–' }}</div>
      <div class="min-w-0">
        <h1 class="truncate text-xl font-bold">{{ opponent }}</h1>
        <p v-if="table" class="text-sm text-(--ui-text-muted)">{{ table.team }} · {{ table.pointsPlus }}:{{ table.pointsMinus }} Punkte</p>
      </div>
    </div>

    <div v-if="fromReminder" class="space-y-2 rounded-2xl bg-(--ui-primary)/10 p-3 ring ring-(--ui-primary)/30">
      <p class="text-sm font-medium"><UIcon name="i-lucide-bell-ring" class="size-4 align-[-3px]" /> {{ reminderTitle }} – Gegneranalyse fürs Team</p>
      <p class="text-xs text-(--ui-text-muted)">Als PDF an die Mannschaft schicken, z. B. in die Team-Gruppe. Diese Seite ist jetzt auch ohne Netz in der Halle verfügbar.</p>
      <UButton block icon="i-lucide-share-2" label="Gegner-PDF teilen" :loading="sharing" :disabled="!season" @click="sharePdf" />
      <p v-if="!season" class="text-xs text-(--ui-text-muted)">Statistik wird geladen …</p>
    </div>
    <UButton
      v-else-if="season"
      block
      color="neutral"
      variant="outline"
      icon="i-lucide-share-2"
      label="Als PDF teilen"
      :loading="sharing"
      @click="sharePdf"
    />

    <NextGameCard v-if="nextDuel" :game="nextDuel" :team="name" />

    <AiSummaryCard v-if="season && league.data.value" v-model:summary="aiSummary" :team-id="id" kind="opponent" :subject="opponent" :facts="aiFacts" />

    <SectionCard v-if="pastDuels.length" title="Direkter Vergleich">
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="g in pastDuels" :key="g.id" :game="g" :perspective="name" :to="`/teams/${id}/spiel/${g.id}`" />
      </div>
    </SectionCard>

    <OpponentComparison v-if="season && ownSeason" :own="ownSeason" :opp="season" :own-label="name" :opp-label="opponent" />

    <ShotChartSection :team-id="id" :opponent="opponent" :games="league.data.value?.games ?? []" :players="season?.players ?? []" />

    <SectionCard v-if="oppKeeperTotal.faced" title="Torhüter:innen des Gegners" :description="`Aus euren live erfassten Würfen · ${oppKeeperTotal.faced} aufs Tor`">
      <KeeperTable :keepers="oppKeepers" :total="oppKeeperTotal" />
    </SectionCard>

    <h2 v-if="season" class="px-1 pt-2 text-sm font-semibold text-(--ui-text-muted)">Saison von {{ opponent }}</h2>
    <SeasonOverview v-if="season" :season="season" :team="opponent" :league="stats.data.value?.teams" />
    <div v-else-if="stats.status.value === 'pending'" class="space-y-3">
      <p class="text-center text-sm text-(--ui-text-muted)">Spielberichte werden ausgewertet …</p>
      <USkeleton v-for="i in 3" :key="i" class="h-32 w-full rounded-2xl" />
    </div>

    <SectionCard v-if="season?.games.length" title="Ergebnisse">
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="r in [...season.games].reverse()" :key="r.game.id" :game="r.game" :perspective="opponent" :to="`/teams/${id}/spiel/${r.game.id}`" />
      </div>
    </SectionCard>

    <SectionCard v-if="opponentNext.length" title="Nächste Spiele des Gegners" description="Gut zum Scouten vor Ort">
      <div class="divide-y divide-(--ui-border)">
        <GameRow v-for="g in opponentNext" :key="g.id" :game="g" :perspective="opponent" />
      </div>
    </SectionCard>
  </div>
</template>
