// Live-Erfassung eines Spiels: Würfe beider Seiten mit Spielzeit, automatisch gespeichert als Wurfbild des Spiels.
// Die Spieluhr liegt im Browser (localStorage), damit sie nach dem Neuöffnen der App weiterläuft.
import { LiveClock, type ClockState, type Game, type Shot } from '#shared'
import type { ShotChartRecord } from '~/repositories/TrainerRepository'

export type SaveState = 'idle' | 'saving' | 'saved' | 'error'

export function useLiveCapture(teamId: string, game: Game, opponent: string) {
  const repo = useTrainerRepo()
  const chart = ref<ShotChartRecord | null>(null)
  const shots = ref<Shot[]>([])
  const loaded = ref(false)
  const saveState = ref<SaveState>('idle')
  const saveError = ref<string | null>(null)

  // --- Spieluhr (Zustand im Browser je Spiel)
  const clockKey = `trainerbank-live-clock-${game.id}`
  const readClock = (): ClockState | undefined => {
    try {
      return JSON.parse(localStorage.getItem(clockKey) ?? 'null') ?? undefined
    } catch {
      return undefined
    }
  }
  const clock = new LiveClock(readClock())
  const seconds = ref(clock.seconds)
  const running = ref(clock.running)
  const sync = () => {
    seconds.value = clock.seconds
    running.value = clock.running
    localStorage.setItem(clockKey, JSON.stringify(clock.toJSON()))
  }
  const timer = setInterval(() => (seconds.value = clock.seconds), 500)
  onScopeDispose(() => clearInterval(timer))
  const toggleClock = () => (clock.toggle(), sync())
  const setClock = (s: number) => (clock.set(s), sync())

  // --- Wurfbild des Spiels laden (ohne Foto, mit dieser Spiel-ID) – angelegt wird es erst beim ersten Wurf
  async function load() {
    const charts = await repo.listShotCharts(teamId, opponent)
    chart.value = charts.find((c) => c.gameId === game.id && !c.path) ?? null
    shots.value = chart.value?.shots.map((s) => ({ ...s })) ?? []
    loaded.value = true
  }

  // --- Speichern: nacheinander (sonst entstehen beim ersten Wurf zwei Wurfbilder), kurz gebündelt
  let queue: Promise<void> = Promise.resolve()
  let pending: ReturnType<typeof setTimeout> | null = null
  function persist() {
    const snapshot = shots.value.map((s) => ({ ...s }))
    queue = queue.then(async () => {
      saveState.value = 'saving'
      try {
        chart.value = chart.value
          ? await repo.updateShotChart({ ...chart.value, shots: snapshot })
          : await repo.addShotChart(
              { teamId, opponent, gameId: game.id, takenOn: game.date, notes: 'Live erfasst', width: null, height: null, shots: snapshot },
              null,
            )
        saveState.value = 'saved'
        saveError.value = null
      } catch (e) {
        saveState.value = 'error'
        saveError.value = (e as Error).message
      }
    })
    return queue
  }
  function scheduleSave() {
    saveState.value = 'saving' // noch nicht gespeichert, auch während der kurzen Wartezeit
    if (pending) clearTimeout(pending)
    pending = setTimeout(() => {
      pending = null
      void persist()
    }, 800)
  }
  /** sofort speichern (beim Verlassen der Seite) */
  async function flush() {
    if (!pending) return queue
    clearTimeout(pending)
    pending = null
    return persist()
  }
  // App geht in den Hintergrund / wird geschlossen -> sofort speichern
  const onHide = () => void flush()
  const onVisibility = () => document.visibilityState === 'hidden' && onHide()
  document.addEventListener('visibilitychange', onVisibility)
  window.addEventListener('pagehide', onHide)
  onScopeDispose(() => {
    document.removeEventListener('visibilitychange', onVisibility)
    window.removeEventListener('pagehide', onHide)
    void flush()
  })

  function add(shot: Omit<Shot, 'id' | 't'>) {
    const s: Shot = { ...shot, id: crypto.randomUUID(), t: clock.seconds }
    shots.value.push(s)
    scheduleSave()
    return s
  }
  function undo() {
    const s = shots.value.pop()
    if (s) scheduleSave()
    return s
  }
  function setResult(id: string, result: Shot['result']) {
    const s = shots.value.find((x) => x.id === id)
    if (!s) return
    s.result = result
    scheduleSave()
  }
  function remove(id: string) {
    shots.value = shots.value.filter((s) => s.id !== id)
    scheduleSave()
  }

  return { chart, shots, loaded, load, add, undo, remove, setResult, flush, saveState, saveError, retry: persist, seconds, running, toggleClock, setClock }
}
