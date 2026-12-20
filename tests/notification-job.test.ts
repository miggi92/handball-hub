import { describe, expect, test } from 'vitest'
import type { Game, PushMessage } from '../shared'
import { NotificationJob } from '../server/services/NotificationJob'

// Minimaler Ersatz für den Supabase-Client: nur die Aufrufe, die der Job nutzt
class FakeDb {
  tables: Record<string, any[]> = { teams: [], team_members: [], push_subscriptions: [], league_snapshots: [] }
  from(table: string) {
    const rows = this.tables[table]!
    const filters: [string, unknown][] = []
    const q: any = {
      select: () => q,
      eq: (col: string, v: unknown) => (filters.push([col, v]), q),
      maybeSingle: async () => ({ data: rows.find((r) => filters.every(([c, v]) => r[c] === v)) ?? null, error: null }),
      upsert: async (row: any) => {
        const i = rows.findIndex((r) => r.og === row.og && r.league_id === row.league_id)
        if (i >= 0) rows[i] = row
        else rows.push(row)
        return { error: null }
      },
      delete: () => ({ eq: async (c: string, v: unknown) => ((this.tables[table] = rows.filter((r) => r[c] !== v)), { error: null }) }),
      then: (ok: (r: unknown) => void) => ok({ data: rows, error: null }), // await from(t).select(cols)
    }
    return q
  }
}

const game = (over: Partial<Game> = {}): Game => ({
  id: '100', reportId: null, nr: '1', date: '2026-12-26', time: '17:00', weekday: 'Sa',
  home: 'TV Musterstadt', guest: 'SU Beispielh. 2', homeGoals: null, guestGoals: null, homeHalftime: null, guestHalftime: null,
  venue: { id: '9', name: 'Musterhalle', street: '', postal: '', town: 'Musterstadt' }, comment: null, ...over,
})

function setup(games: Game[]) {
  const db = new FakeDb()
  db.tables.teams!.push({ id: 't1', owner_id: 'u1', og: 216, league_id: 7, team_name: 'SU Beispielh. 2' })
  db.tables.push_subscriptions!.push(
    { id: 's1', owner_id: 'u1', endpoint: 'e1', p256dh: 'k', auth: 'a', notify_results: true, notify_changes: false, notify_reminders: true },
    { id: 's2', owner_id: 'u1', endpoint: 'gone', p256dh: 'k', auth: 'a', notify_results: true, notify_changes: true, notify_reminders: true },
  )
  const league = { games }
  const h4a: any = { league: async () => league }
  const sent: [string, PushMessage][] = []
  const push: any = { send: async (s: { endpoint: string }, m: PushMessage) => (sent.push([s.endpoint, m]), s.endpoint === 'gone' ? 'gone' : 'sent') }
  const job = new NotificationJob(db as any, h4a, push, () => new Date('2026-12-19T10:00:00Z'))
  return { db, league, sent, job }
}

describe('NotificationJob', () => {
  test('erster Lauf legt nur den Snapshot an, danach werden Änderungen gemeldet', async () => {
    const { db, league, sent, job } = setup([game()])
    expect(await job.run()).toMatchObject({ leagues: 1, changes: 0, sent: 0 })
    expect(db.tables.league_snapshots).toHaveLength(1)

    league.games = [game({ homeGoals: 20, guestGoals: 24 })]
    const r = await job.run()
    expect(r).toMatchObject({ changes: 1, sent: 1, removed: 1 })
    expect(sent.find(([e]) => e === 'e1')![1].title).toBe('Sieg: TV Musterstadt – SU Beispielh. 2 20:24')
    expect(db.tables.push_subscriptions!.map((s) => s.id)).toEqual(['s1']) // abgelaufenes Abo entfernt
  })

  test('Einstellungen je Ereignistyp werden beachtet', async () => {
    const { league, sent, job } = setup([game()])
    await job.run()
    league.games = [game({ time: '19:00' })]
    await job.run()
    expect(sent.filter(([e]) => e === 'e1')).toEqual([]) // s1 hat Verlegungen abgeschaltet
    expect(sent.filter(([e]) => e === 'gone')).toHaveLength(1)
  })

  test('Mitglieder geteilter Mannschaften bekommen die Nachrichten auch', async () => {
    const { db, league, sent, job } = setup([game()])
    db.tables.team_members!.push({ team_id: 't1', user_id: 'u2' })
    db.tables.push_subscriptions!.push({ id: 's3', owner_id: 'u2', endpoint: 'co', p256dh: 'k', auth: 'a', notify_results: true, notify_changes: true, notify_reminders: true })
    await job.run()
    league.games = [game({ homeGoals: 20, guestGoals: 24 })]
    await job.run()
    expect(sent.filter(([e]) => e === 'co').map(([, m]) => m.title)).toEqual(['Sieg: TV Musterstadt – SU Beispielh. 2 20:24'])
  })
})
