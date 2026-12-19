import type { InstallState } from '~/services/InstallPrompt'

/** Installations-Zustand der App + Aktion für den „App installieren“-Button */
export function useInstall() {
  const state = useState<InstallState>('install-state', () => 'manual')
  const { $installPrompt } = useNuxtApp()
  const install = () => $installPrompt.install()
  return { state, install }
}
