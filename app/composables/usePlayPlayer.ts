// Spielzug abspielen: zählt die Schritte hoch und liefert den Fortschritt (0 … 1) innerhalb des Schritts
export function usePlayPlayer(count: () => number, at: Ref<number>) {
  const STEP_MS = 1100
  const PAUSE_MS = 500
  const playing = ref(false)
  /** null = steht; sonst Fortschritt vom vorigen zum aktuellen Schritt */
  const progress = ref<number | null>(null)
  const slow = ref(false)
  let frame = 0

  function stop() {
    cancelAnimationFrame(frame)
    playing.value = false
    progress.value = null
  }

  function start() {
    if (count() < 2) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    playing.value = true
    at.value = 0
    let from = performance.now() + PAUSE_MS
    const tick = (now: number) => {
      const ms = STEP_MS * (slow.value ? 2 : 1)
      if (now >= from) {
        if (at.value === 0) at.value = 1
        const t = Math.min(1, (now - from) / ms)
        progress.value = calm ? 1 : t * t * (3 - 2 * t)
        if (now - from >= ms + PAUSE_MS) {
          if (at.value >= count() - 1) return stop()
          at.value++
          progress.value = calm ? 1 : 0
          from = now
        }
      }
      frame = requestAnimationFrame(tick)
    }
    frame = requestAnimationFrame(tick)
  }

  onBeforeUnmount(stop)
  return { playing, progress, slow, start, stop }
}
