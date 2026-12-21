<script setup lang="ts">
// Erfassungsoberfläche: Spieluhr, Seite (wir/Gegner), Rückennummer, Wurf antippen, Ergebnis, letzte Würfe, Liveticker.
import { LiveClock, SHOT_RESULTS, ShotGeometry, ShotStats, type Game, type Point, type SeasonPlayer, type ShotResult, type ShotSide } from '#shared'

const props = defineProps<{
  teamId: string
  game: Game
  own: string
  opponent: string
  og?: number
  leagueId: number
  ownPlayers: SeasonPlayer[]
  oppPlayers: SeasonPlayer[]
}>()

const live = useLiveCapture(props.teamId, props.game, props.opponent)
const { shots, seconds, running } = live
const { access, me } = useTeamAccess(() => props.teamId)
const toast = useToast()
const { metaFor } = usePlayers(() => [props.own, props.opponent])
onMounted(() => live.load().catch((e) => toast.add({ title: 'Wurfbild konnte nicht geladen werden', description: (e as Error).message, color: 'error' })))
onBeforeRouteLeave(() => live.flush())

// Fremdes Live-Wurfbild ohne Bearbeitungsrecht -> nur ansehen
const readOnly = computed(() => !!live.chart.value && !access.value.editShotChart(live.chart.value.ownerId, me.value))

// --- Auswahl
const side = ref<ShotSide>('opp')
const nr = reactive<Record<ShotSide, string | null>>({ own: null, opp: null })
const newNr = ref('')
const sevenM = ref(false)
const pos = ref<Point | null>(null)
const target = ref<{ gx: number | null; gy: number | null } | null>(null)

const rosters = computed(() => ({ own: ShotStats.roster(props.ownPlayers), opp: ShotStats.roster(props.oppPlayers) }))
const roster = computed(() => rosters.value[side.value])
const sideShots = computed(() => ShotStats.side(shots.value, side.value))
const numbers = computed(() => {
  const set = new Set([...roster.value.keys(), ...sideShots.value.map((s) => s.nr)])
  if (nr[side.value]) set.add(nr[side.value]!)
  return [...set].sort((a, b) => Number(a) - Number(b))
})
const count = (n: string) => sideShots.value.filter((s) => s.nr === n).length
const label = (s: ShotSide) => (s === 'own' ? props.own : props.opponent)
const goals = (s: ShotSide) => ShotStats.tally(ShotStats.side(shots.value, s)).goals
const ownHome = computed(() => props.game.home === props.own)
const score = computed(() => (ownHome.value ? `${goals('own')}:${goals('opp')}` : `${goals('opp')}:${goals('own')}`))

// --- Torhüter:in im Tor: wirft der Gegner, steht unsere im Tor (und umgekehrt).
// Gemerkt je Spiel im Browser, damit nach dem Neuöffnen nicht neu gewählt werden muss.
const keeperKey = `trainerbank-live-keeper-${props.game.id}`
const keeper = reactive<Record<ShotSide, string | null>>({ own: null, opp: null })
onMounted(() => {
  try {
    Object.assign(keeper, JSON.parse(localStorage.getItem(keeperKey) ?? '{}'))
  } catch {}
})
watch(keeper, () => localStorage.setItem(keeperKey, JSON.stringify(keeper)))
/** Seite, deren Torhüter:in den aktuellen Wurf abwehrt */
const keeperSide = computed<ShotSide>(() => (side.value === 'own' ? 'opp' : 'own'))
const keeperPlayers = (s: ShotSide) => (s === 'own' ? props.ownPlayers : props.oppPlayers)
const keeperNumbers = computed(() => {
  const s = keeperSide.value
  const meta = metaFor(label(s))
  const set = new Set<string>()
  // Als TW hinterlegte Spieler:innen, dann bereits eingesetzte, dann die aktuelle Wahl
  for (const p of keeperPlayers(s)) if (meta.get(p.key)?.position === 'TW' && p.nr) set.add(p.nr)
  for (const sh of ShotStats.side(shots.value, s === 'own' ? 'opp' : 'own')) if (sh.gk) set.add(sh.gk)
  if (keeper[s]) set.add(keeper[s]!)
  return [...set].sort((a, b) => Number(a) - Number(b))
})
const newKeeper = ref('')
function addKeeper() {
  const n = newKeeper.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!n) return
  keeper[keeperSide.value] = n
  newKeeper.value = ''
}
const keeperName = computed(() => {
  const n = keeper[keeperSide.value]
  return n ? rosters.value[keeperSide.value].get(n) ?? '' : ''
})

function reset() {
  pos.value = null
  target.value = null
}
watch(side, reset)
function addNr() {
  const n = newNr.value.replace(/\D/g, '').replace(/^0+(?=\d)/, '')
  if (!n) return
  nr[side.value] = n
  newNr.value = ''
}

const step = computed(() => {
  if (!nr[side.value]) return 'Rückennummer wählen'
  if (target.value) return 'Ergebnis wählen'
  if (sevenM.value) return '7m: Ziel im Tor antippen (oder „Ohne Ziel")'
  return pos.value ? 'Ziel im Tor antippen (oder „Ohne Ziel")' : 'Wurfposition im Feld antippen'
})
const from = computed(() => (sevenM.value ? ShotGeometry.SEVEN_M : pos.value))

function onCourt(p: Point) {
  if (!nr[side.value]) return toast.add({ title: 'Erst die Rückennummer wählen', color: 'warning' })
  if (sevenM.value) return
  pos.value = p
  target.value = null
}
function onGoal(t: { gx: number | null; gy: number | null }) {
  if (!nr[side.value]) return toast.add({ title: 'Erst die Rückennummer wählen', color: 'warning' })
  if (!from.value) return toast.add({ title: 'Erst die Wurfposition im Feld antippen', color: 'warning' })
  target.value = t
}
function commit(result: ShotResult) {
  const n = nr[side.value]
  if (!n || !from.value || !target.value) return
  live.add({ nr: n, x: from.value.x, y: from.value.y, ...target.value, result, sevenM: sevenM.value, side: side.value, gk: keeper[keeperSide.value] })
  sevenM.value = false
  reset()
}
function undo() {
  const s = live.undo()
  if (s) toast.add({ title: `Wurf von #${s.nr} entfernt`, color: 'neutral', icon: 'i-lucide-undo-2' })
}

// Vorschau des angefangenen Wurfs auf dem Feld
const preview = computed(() => {
  const n = nr[side.value]
  if (!n || !from.value || !target.value) return sideShots.value
  return [...sideShots.value, { id: 'preview', nr: n, x: from.value.x, y: from.value.y, ...target.value, result: 'unknown' as const, sevenM: sevenM.value }]
})
const results: [ShotResult, string][] = (['goal', 'saved', 'miss', 'blocked'] as const).map((k) => [k, SHOT_RESULTS[k]])
const recent = computed(() => [...shots.value].reverse().slice(0, 6))

// --- Uhr
function setClock(s: number) {
  live.setClock(s)
  toast.add({ title: `Spielzeit auf ${LiveClock.format(s)} gestellt`, color: 'neutral', icon: 'i-lucide-timer' })
}
const clockMenu = computed(() => [
  [
    { label: '2. Halbzeit (30:00)', icon: 'i-lucide-flag', onSelect: () => setClock(LiveClock.HALF) },
    { label: '1 Minute vor', icon: 'i-lucide-fast-forward', onSelect: () => live.setClock(seconds.value + 60) },
    { label: '1 Minute zurück', icon: 'i-lucide-rewind', onSelect: () => live.setClock(Math.max(0, seconds.value - 60)) },
    { label: 'Auf 0:00 zurücksetzen', icon: 'i-lucide-rotate-ccw', onSelect: () => setClock(0) },
  ],
])
const summarySide = ref<ShotSide>('own')
</script>

<template>
  <div class="space-y-3">
    <!-- Spielstand der erfassten Würfe + Uhr -->
    <div class="rounded-2xl bg-(--color-court) p-4 text-white">
      <div class="flex items-center justify-between text-xs text-white/70">
        <span>Live-Erfassung</span>
        <span v-if="live.saveState.value === 'saving'"><UIcon name="i-lucide-loader-circle" class="size-3 animate-spin align-[-2px]" /> speichert …</span>
        <span v-else-if="live.saveState.value === 'saved'"><UIcon name="i-lucide-cloud-check" class="size-3 align-[-2px]" /> gespeichert</span>
        <button v-else-if="live.saveState.value === 'error'" type="button" class="text-red-300 underline" @click="live.retry()">Nicht gespeichert – erneut versuchen</button>
      </div>
      <div class="mt-2 grid grid-cols-[1fr_auto_1fr] items-center gap-2 text-center">
        <p class="text-sm font-semibold" :class="ownHome && 'text-bank-400'">{{ game.home }}</p>
        <p class="tabular text-3xl font-extrabold">{{ score }}</p>
        <p class="text-sm font-semibold" :class="!ownHome && 'text-bank-400'">{{ game.guest }}</p>
      </div>
      <div class="mt-3 flex items-center justify-center gap-2">
        <UButton :color="running ? 'warning' : 'primary'" :icon="running ? 'i-lucide-pause' : 'i-lucide-play'" :aria-label="running ? 'Uhr anhalten' : 'Uhr starten'" @click="live.toggleClock()" />
        <p class="tabular min-w-20 text-center text-2xl font-bold">{{ LiveClock.format(seconds) }}</p>
        <UDropdownMenu :items="clockMenu">
          <UButton color="neutral" variant="ghost" icon="i-lucide-ellipsis" aria-label="Uhr stellen" class="text-white hover:bg-white/10" />
        </UDropdownMenu>
      </div>
      <p class="mt-1 text-center text-xs text-white/60">Tore aus den erfassten Würfen</p>
    </div>

    <UAlert v-if="readOnly" color="neutral" icon="i-lucide-eye" title="Nur ansehen" description="Diese Live-Erfassung hat jemand anderes angelegt. Ändern dürfen sie nur Trainer:innen." />

    <USkeleton v-else-if="!live.loaded.value" class="h-64 w-full rounded-2xl" />
    <SectionCard v-else title="Wurf erfassen">
      <UTabs v-model="side" :items="[{ label: `Wir (${own})`, value: 'own' }, { label: `Gegner (${opponent})`, value: 'opp' }]" :content="false" size="sm" class="mb-2" />

      <div class="flex gap-1.5 overflow-x-auto pb-1">
        <UButton
          v-for="n in numbers"
          :key="n"
          size="sm"
          :variant="n === nr[side] ? 'solid' : 'outline'"
          :color="n === nr[side] ? 'primary' : 'neutral'"
          class="shrink-0"
          @click="nr[side] = n"
        >
          #{{ n }}<span v-if="count(n)" class="text-xs opacity-70">·{{ count(n) }}</span>
        </UButton>
        <form class="flex shrink-0 gap-1" @submit.prevent="addNr">
          <UInput v-model="newNr" size="sm" inputmode="numeric" placeholder="Nr." class="w-16" />
          <UButton size="sm" variant="soft" icon="i-lucide-plus" type="submit" aria-label="Nummer hinzufügen" />
        </form>
      </div>
      <div class="mt-1 flex items-center gap-2">
        <p class="min-w-0 flex-1 truncate text-sm font-medium">{{ nr[side] ? `#${nr[side]} ${roster.get(nr[side]!) ?? ''}` : '' }}</p>
        <USwitch v-model="sevenM" label="7m" @update:model-value="reset" />
      </div>

      <div class="mt-2 flex items-center gap-1.5 overflow-x-auto rounded-lg bg-(--ui-bg-elevated) px-2 py-1.5">
        <span class="shrink-0 text-xs text-(--ui-text-muted)"><UIcon name="i-lucide-shield" class="size-3 align-[-1px]" /> Im Tor ({{ label(keeperSide) }}):</span>
        <UButton
          v-for="n in keeperNumbers"
          :key="n"
          size="xs"
          :variant="n === keeper[keeperSide] ? 'solid' : 'outline'"
          :color="n === keeper[keeperSide] ? 'primary' : 'neutral'"
          class="shrink-0"
          @click="keeper[keeperSide] = n === keeper[keeperSide] ? null : n"
        >
          #{{ n }}
        </UButton>
        <form class="flex shrink-0 gap-1" @submit.prevent="addKeeper">
          <UInput v-model="newKeeper" size="xs" inputmode="numeric" placeholder="TW-Nr." class="w-16" aria-label="Torhüter-Nummer" />
          <UButton size="xs" variant="soft" icon="i-lucide-plus" type="submit" aria-label="Torhüter:in setzen" />
        </form>
        <span v-if="keeperName" class="shrink-0 truncate text-xs">{{ keeperName }}</span>
      </div>

      <p class="mt-1 text-xs text-(--ui-text-muted)"><UIcon name="i-lucide-pointer" class="size-3 align-[-1px]" /> {{ step }}</p>
      <div class="mt-1 rounded-xl ring ring-(--ui-border)">
        <ShotCourt :shots="preview" :highlight="nr[side]" :pending="sevenM ? null : pos" interactive label="Wurf erfassen" @court="onCourt" @goal="onGoal" />
      </div>

      <div v-if="target" class="mt-2 grid grid-cols-2 gap-2">
        <UButton v-for="[k, text] in results" :key="k" size="xl" block :style="{ background: SHOT_COLORS[k], color: '#fff' }" @click="commit(k)">{{ text }}</UButton>
      </div>
      <div class="mt-2 flex gap-2">
        <UButton v-if="from && !target" size="sm" variant="soft" color="neutral" @click="onGoal({ gx: null, gy: null })">Ohne Ziel</UButton>
        <UButton v-if="pos || target" size="sm" variant="ghost" color="neutral" icon="i-lucide-x" @click="reset">Abbrechen</UButton>
        <UButton class="ml-auto" size="sm" variant="soft" color="neutral" icon="i-lucide-undo-2" :disabled="!shots.length" @click="undo">Letzten Wurf löschen</UButton>
      </div>

      <ul v-if="recent.length" class="mt-2 divide-y divide-(--ui-border) text-sm">
        <li v-for="s in recent" :key="s.id" class="flex items-center gap-2 py-1.5">
          <span class="tabular w-10 shrink-0 text-xs text-(--ui-text-muted)">{{ s.t != null ? LiveClock.minute(s.t) : '' }}</span>
          <span class="rounded-md px-1.5 py-0.5 text-xs font-medium text-white" :style="{ background: SHOT_COLORS[s.result] }">{{ SHOT_RESULTS[s.result] }}</span>
          <span class="min-w-0 flex-1 truncate">#{{ s.nr }} · {{ s.side === 'own' ? own : opponent }}<template v-if="s.sevenM"> · 7m</template><template v-if="s.gk"> · TW #{{ s.gk }}</template></span>
          <UButton size="xs" variant="ghost" color="neutral" icon="i-lucide-x" aria-label="Wurf löschen" @click="live.remove(s.id)" />
        </li>
      </ul>
    </SectionCard>

    <LiveTickerPanel :og="og" :league-id="leagueId" :game="game" @time="setClock" />

    <SectionCard v-if="shots.length" title="Auswertung">
      <UTabs v-model="summarySide" :items="[{ label: own, value: 'own' }, { label: opponent, value: 'opp' }]" :content="false" size="sm" class="mb-2" />
      <ShotSummary :shots="ShotStats.side(shots, summarySide)" :roster="rosters[summarySide]" />
    </SectionCard>
  </div>
</template>
