// Gespeicherte Anmeldung ohne Netz lesen. Supabase verwirft eine abgelaufene Sitzung nicht, liefert sie aber ohne
// Netz (Erneuern schlägt fehl) auch nicht heraus – die App würde dann zur Anmeldung springen. Hier lesen wir sie
// direkt aus dem Speicher des Supabase-Clients; mit Netz erneuert Supabase sie danach automatisch.
import type { Session, SupabaseClient } from '@supabase/supabase-js'

interface AuthInternals {
  storage?: { getItem(key: string): string | null | Promise<string | null> }
  storageKey?: string
}

export class StoredSession {
  static async read(client: SupabaseClient): Promise<Session | null> {
    const auth = client.auth as unknown as AuthInternals
    if (!auth.storage || !auth.storageKey) return null
    try {
      const raw = await auth.storage.getItem(auth.storageKey)
      return StoredSession.parse(raw)
    } catch {
      return null
    }
  }

  /** Sitzung aus den Cookies von @supabase/ssr (Name, ggf. in Teile name.0, name.1 … aufgeteilt) */
  static fromCookies(cookies: string, name: string): Session | null {
    const jar = new Map(
      cookies
        .split(/;\s*/)
        .filter(Boolean)
        .map((c) => {
          const i = c.indexOf('=')
          return [decodeURIComponent(c.slice(0, i)), decodeURIComponent(c.slice(i + 1))] as const
        }),
    )
    if (jar.has(name)) return StoredSession.parse(jar.get(name))
    let raw = ''
    for (let i = 0; jar.has(`${name}.${i}`); i++) raw += jar.get(`${name}.${i}`)
    return StoredSession.parse(raw)
  }

  /** abgelaufen (mit etwas Vorlauf, wie Supabase selbst) */
  static expired(s: Session, now = Date.now()) {
    return !s.expires_at || s.expires_at * 1000 < now + 30_000
  }

  static parse(raw: string | null | undefined): Session | null {
    if (!raw) return null
    try {
      const text = raw.startsWith('base64-') ? StoredSession.fromBase64Url(raw.slice(7)) : raw
      const s = JSON.parse(text) as Session | { currentSession?: Session }
      const session = 'currentSession' in s && s.currentSession ? s.currentSession : (s as Session)
      return session?.user?.id && session.access_token ? session : null
    } catch {
      return null
    }
  }

  private static fromBase64Url(b64: string) {
    const norm = b64.replace(/-/g, '+').replace(/_/g, '/')
    const bin = atob(norm + '='.repeat((4 - (norm.length % 4)) % 4))
    return new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0)))
  }
}
