// Läuft VOR dem Supabase-Plugin: Ist die gespeicherte Sitzung abgelaufen, würde Supabase beim Start bis zu ~30 s
// versuchen, sie zu erneuern – ohne Netz in der Halle startet die App dann gefühlt nicht. Wir setzen die gespeicherte
// Sitzung vorab; Supabase überspringt dann das Warten und erneuert sie im Hintergrund, sobald Netz da ist.
import { StoredSession } from '~/services/StoredSession'

export default defineNuxtPlugin({
  name: 'offline-session-early',
  order: -30, // Supabase-Plugin: enforce 'pre' = -20
  setup() {
    const config = useRuntimeConfig().public
    if (config.demo) return
    const name = String((config.supabase as { cookiePrefix?: string }).cookiePrefix ?? '')
    if (!name) return
    const stored = StoredSession.fromCookies(document.cookie, name)
    if (!stored || !StoredSession.expired(stored)) return
    useSupabaseSession().value = stored
    useSupabaseUser().value = { ...stored.user, sub: stored.user.id } as never
  },
})
