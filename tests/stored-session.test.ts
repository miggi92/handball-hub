import { describe, expect, it } from 'vitest'
import { StoredSession } from '../app/services/StoredSession'

const session = { access_token: 'a', refresh_token: 'r', expires_at: 1, user: { id: 'u1' } }
const b64url = (s: string) => Buffer.from(s).toString('base64').replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')

describe('StoredSession', () => {
  it('liest JSON und das Cookie-Format von @supabase/ssr (base64-)', () => {
    expect(StoredSession.parse(JSON.stringify(session))?.user.id).toBe('u1')
    expect(StoredSession.parse(`base64-${b64url(JSON.stringify(session))}`)?.user.id).toBe('u1')
  })
  it('ignoriert Unbrauchbares', () => {
    expect(StoredSession.parse(null)).toBeNull()
    expect(StoredSession.parse('kaputt')).toBeNull()
    expect(StoredSession.parse(JSON.stringify({ user: { id: 'x' } }))).toBeNull()
  })
  it('liest über den Speicher des Clients', async () => {
    const client = { auth: { storageKey: 'k', storage: { getItem: async (k: string) => (k === 'k' ? JSON.stringify(session) : null) } } }
    expect((await StoredSession.read(client as never))?.user.id).toBe('u1')
  })
})

describe('StoredSession.fromCookies', () => {
  const value = `base64-${b64url(JSON.stringify(session))}`
  it('liest ein Cookie und aufgeteilte Cookies', () => {
    expect(StoredSession.fromCookies(`a=1; sb-x-auth-token=${value}`, 'sb-x-auth-token')?.user.id).toBe('u1')
    const half = Math.floor(value.length / 2)
    expect(StoredSession.fromCookies(`sb-x-auth-token.0=${value.slice(0, half)}; sb-x-auth-token.1=${value.slice(half)}`, 'sb-x-auth-token')?.user.id).toBe('u1')
    expect(StoredSession.fromCookies('a=1', 'sb-x-auth-token')).toBeNull()
  })
  it('erkennt abgelaufene Sitzungen', () => {
    expect(StoredSession.expired({ ...session, expires_at: 100 } as never, 200_000)).toBe(true)
    expect(StoredSession.expired({ ...session, expires_at: 1000 } as never, 200_000)).toBe(false)
  })
})
