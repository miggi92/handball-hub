// Meldet eine neue Version der App (wichtig für die installierte App, die lange im Hintergrund weiterläuft).
import { UpdateWatcher } from '~/services/UpdateWatcher'

export default defineNuxtPlugin((nuxtApp) => {
  const config = useRuntimeConfig()
  nuxtApp.hook('app:mounted', () => {
    const toast = useToast()
    const url = `${config.app.baseURL}${config.app.buildAssetsDir.replace(/^\/+/, '')}builds/latest.json`.replace(/\/{2,}/g, '/')
    new UpdateWatcher(config.app.buildId, url, () =>
      toast.add({
        id: 'app-update',
        title: 'Neue Version verfügbar',
        description: 'Neu laden, um die neuen Funktionen zu nutzen.',
        icon: 'i-lucide-sparkles',
        color: 'primary',
        duration: 0,
        actions: [{ label: 'Neu laden', icon: 'i-lucide-refresh-cw', color: 'primary', onClick: () => window.location.reload() }],
      }),
    ).start()
  })
})
