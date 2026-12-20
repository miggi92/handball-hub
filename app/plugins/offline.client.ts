// Offline-Modus: Netzstatus beobachten, wartende Änderungen übertragen, App-Dateien für den Service Worker vormerken.
import { OfflineTrainerRepository } from '~/repositories/OfflineTrainerRepository'

export default defineNuxtPlugin(() => {
  const { online, status } = useSync()
  online.value = navigator.onLine
  const repo = useTrainerRepo()

  if (repo instanceof OfflineTrainerRepository) {
    repo.onStatus((s) => (status.value = s))
    const sync = () => navigator.onLine && void repo.sync()
    window.addEventListener('online', sync)
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && sync())
    setInterval(() => status.value.pending > status.value.failed.length && sync(), 30_000)
    sync()
  }

  window.addEventListener('online', () => (online.value = true))
  window.addEventListener('offline', () => (online.value = false))

  // Service Worker: alle Dateien der aktuellen App-Version zwischenspeichern, damit sie auch ohne Netz startet
  if ('serviceWorker' in navigator && navigator.onLine) {
    navigator.serviceWorker.ready
      .then((reg) => reg.active?.postMessage({ type: 'precache' }))
      .catch(() => {})
  }
})
