// Ohne (brauchbares) Netz mit abgelaufener Sitzung angemeldet bleiben – sonst Sprung zur Anmeldung in der Halle.
// Läuft nach dem Supabase-Plugin und vor der ersten Navigation (dort prüft Supabase die Anmeldung).
// Supabase setzt die Sitzung beim Start ggf. noch einmal auf null; dann stellen wir sie erneut her.
import { OfflineTrainerRepository } from '~/repositories/OfflineTrainerRepository'
import { StoredSession } from '~/services/StoredSession'

export default defineNuxtPlugin(async () => {
  if (useRuntimeConfig().public.demo) return
  const client = useSupabaseClient()
  const session = useSupabaseSession()
  const user = useSupabaseUser()

  async function restore() {
    if (session.value) return
    const { data, error } = await client.auth.getSession()
    if (data.session) return
    // nur bei Netzfehlern; abgemeldet oder widerrufen bleibt abgemeldet
    const network = !navigator.onLine || error?.name === 'AuthRetryableFetchError' || OfflineTrainerRepository.isNetworkError(error)
    if (!network) return
    const stored = await StoredSession.read(client)
    if (!stored || session.value) return
    session.value = stored
    user.value = { ...stored.user, sub: stored.user.id } as never
  }

  await restore()
  watch(session, (s) => !s && void restore())
})
