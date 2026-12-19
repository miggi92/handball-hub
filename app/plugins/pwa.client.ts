// Startet früh: Service Worker registrieren (Push + Installierbarkeit) und das Installations-Ereignis abfangen.
import { InstallPrompt, type InstallState } from '~/services/InstallPrompt'

export default defineNuxtPlugin(() => {
  const state = useState<InstallState>('install-state', () => 'manual')
  const prompt = new InstallPrompt((s) => (state.value = s))
  prompt.listen()

  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('/sw.js').catch((e) => console.warn('Service Worker:', e))
  }

  return { provide: { installPrompt: prompt } }
})
