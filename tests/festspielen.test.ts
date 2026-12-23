import { describe, expect, test } from 'vitest'
import { ClubFestspielen, LeagueClass, type FestspielenCategory, type FestspielenGame, type League, type LeagueInfo, type ParsedReport } from '../shared'
import { FestspielenStore } from '../server/services/FestspielenStore'
import { FestspielenSource, type FestspielenIndex } from '../server/services/FestspielenSource'

let nr = 0
const game = (cat: FestspielenCategory, date: string, home: string, names: string[]): FestspielenGame => ({
  gID: String(++nr), sGID: String(nr), lId: 1, cat, date, time: '18:00', home, guest: 'SG Gast', homeGoals: '20', guestGoals: '0',
  roster: { home: names.map((name, i) => ({ nr: String(i + 1), name })), guest: [] },
})

describe('LeagueClass', () => {
  test.each([
    ['M-BOL-NF', 'm', 'M'], ['F-BOL-NF', 'w', 'F'], ['mA-BOL-NF', 'm', 'mA'], ['wB-BL-1-NF', 'w', 'wB'],
    ['M-2BK-1-NF', 'm', 'M'], ['M32-1-NF', 'm', null], ['m-BOL', 'm', 'M'], ['f-BOL', 'w', 'F'], ['W-BOL', 'w', 'F'], ['mC-BL-NF', 'm', null], ['wJB-BL', 'w', 'wB'],
    ['gE-BL-NF', null, null], ['Mini-NF', null, null], ['Freund', null, null], ['', null, null],
  ])('%s', (short, gender, category) => {
    expect(LeagueClass.gender(short)).toBe(gender)
    expect(LeagueClass.category(short)).toBe(category)
  })
  test('Liganame als Rückfall', () => {
    expect(LeagueClass.gender('', 'Männer Bezirksoberliga')).toBe('m')
    expect(LeagueClass.gender('', 'Frauen Bezirksoberliga')).toBe('w')
    expect(LeagueClass.gender('', 'weibliche A-Jugend Oberliga')).toBe('w')
  })
})

describe('ClubFestspielen', () => {
  const games = [
    game('M', '2026-09-01', 'TV Muster', ['Max Muster']),
    game('F', '2026-09-01', 'TV Muster', ['Anna Beispiel']),
    game('M', '2026-09-08', 'TV Muster', ['Max Muster']),
    game('F', '2026-09-08', 'TV Muster', ['Berta Beispiel']),
    game('M', '2026-09-15', 'TV Muster 2', ['Max Muster', 'Jan Jung']),
    game('F', '2026-09-15', 'TV Muster 2', ['Anna Beispiel']),
    game('mA', '2026-09-16', 'JSG Muster', ['Jan Jung']),
    game('mB', '2026-09-17', 'JSG Muster', ['Jan Jung']),
  ]
  test('Männer und Frauen desselben Vereins bleiben getrennt', () => {
    const m = ClubFestspielen.compute(games, 'TV Muster', 'm', '2026-10-01')
    const w = ClubFestspielen.compute(games, 'TV Muster', 'w', '2026-10-01')
    expect(m.players.map((p) => p.name).sort()).toEqual(['Jan Jung', 'Max Muster'])
    expect(w.players.map((p) => p.name).sort()).toEqual(['Anna Beispiel', 'Berta Beispiel'])
    expect(m.players.find((p) => p.name === 'Max Muster')).toMatchObject({ status: 'fest', lockedIn: 'TV Muster', blocked: ['TV Muster 2'], violations: 1 })
    expect(w.violations).toEqual([])
  })
  test('Texte für Männer', () => {
    const m = ClubFestspielen.compute(games, 'TV Muster', 'm', '2026-10-01')
    const jan = m.players.find((p) => p.name === 'Jan Jung')!
    expect(jan.youth).toBe(true)
    expect(jan.youthTeams.map((y) => y.team)).toEqual(['JSG Muster (mA)', 'JSG Muster (mB)'])
    expect(m.violations.flatMap((v) => v.reasons.map((r) => r.text))).toContain('schon in Männer und A-Jugend eingesetzt (max. 2 Altersklassen)')
  })
})

describe('FestspielenSource', () => {
  const index: FestspielenIndex = {
    updatedAt: '2026-10-01T00:00:00Z',
    districts: [{ id: 231, name: 'Bezirk', clubs: ['TV Muster'] }],
    clubDistricts: { 'TV Muster': [231], 'TV Nurmänner': [231] },
  }
  const info = (id: number, short: string): LeagueInfo => ({ id, short, name: short, gender: null, ageGroup: null })
  const h4a = (loaded: number[]) => ({
    leagues: async (_og: number, d?: number) => (d ? [info(1, 'M-BOL-NF'), info(2, 'F-BOL-NF'), info(3, 'mC-BL-NF')] : [info(4, 'M-VL-BW')]),
    league: async (_og: number, id: number) => {
      loaded.push(id)
      const g = { id: `g${id}`, reportId: `r${id}`, date: '2026-09-01', time: '18:00', home: id === 1 ? 'TV Muster 2' : 'TV Muster', guest: 'SG Gast', homeGoals: 0, guestGoals: 9 }
      return { games: [g, { ...g, id: `x${id}`, home: 'SG Fremd' }] } as unknown as League
    },
    reports: async (items: { sGID: string }[]) =>
      new Map(items.map((i) => [i.sGID, { home: { players: [{ nr: '7', name: 'Max Muster', goals: 3 }] }, guest: { players: [] } } as unknown as ParsedReport])),
  })
  test('Männer: nur Männer-Ligen aus Bezirk und Verband, nur eigene Spiele', async () => {
    const loaded: number[] = []
    const d = await new FestspielenSource('/x').men(index, 216, 'TV Muster', h4a(loaded))
    expect(loaded.sort()).toEqual([1, 4])
    expect(d.games.map((g) => [g.gID, g.cat]).sort()).toEqual([['g1', 'M'], ['g4', 'M']])
    expect(d.games[0]!.roster!.home).toEqual([{ nr: '7', name: 'Max Muster' }])
  })
  test('fehlende Liga ergibt einen Fehler statt eines falschen Status', async () => {
    const broken = { ...h4a([]), league: async () => Promise.reject(new Error('HTTP 500')) }
    await expect(new FestspielenSource('/x').men(index, 216, 'TV Muster', broken)).rejects.toThrow('HTTP 500')
  })
  test('Erneuern lädt nur die Ligen des Vereins, nach einem Tag wieder alle', async () => {
    const src = new FestspielenSource('/x')
    const loaded: number[] = []
    const api = h4a(loaded)
    api.league = async (og, id) => (id === 4 ? (loaded.push(4), { games: [] } as unknown as League) : h4a(loaded).league(og, id))
    const first = await src.men(index, 216, 'TV Muster', api)
    expect(first.leagues!.ids).toEqual([{ id: 1, cat: 'M' }])
    loaded.length = 0
    const second = await src.men(index, 216, 'TV Muster', api, first)
    expect(loaded).toEqual([1])
    expect(second.games).toEqual(first.games)
    expect(second.leagues!.scannedAt).toBe(first.leagues!.scannedAt)
    loaded.length = 0
    await src.men(index, 216, 'TV Muster', api, { ...first, leagues: { ...first.leagues!, scannedAt: '2026-01-01T00:00:00Z' } })
    expect(loaded.sort()).toEqual([1, 4])
  })
  test('Vereinsliste je Klasse', () => {
    expect(FestspielenSource.clubs(index, 'w')).toEqual(['TV Muster'])
    expect(FestspielenSource.clubs(index, 'm')).toEqual(['TV Muster', 'TV Nurmänner'])
  })
})

describe('FestspielenStore', () => {
  const fakeDb = () => {
    const rows = new Map<string, unknown>()
    const reads: string[] = []
    const from = () => ({
      select: () => ({ eq: (_c: string, key: string) => ({ maybeSingle: async () => (reads.push(key), { data: rows.has(key) ? { data: rows.get(key) } : null }) }) }),
      upsert: async (r: { key: string; data: unknown }) => (rows.set(r.key, r.data), { error: null }),
    })
    return { rows, reads, db: { from } as never }
  }
  test('frischer Stand aus dem Speicher, alter wird mit der Datenbank abgeglichen', async () => {
    const { rows, reads, db } = fakeDb()
    const store = new FestspielenStore(db)
    const at = (min: number) => ({ updatedAt: new Date(Date.now() - min * 60_000).toISOString(), games: [] })
    expect(await store.get('a')).toBeNull()
    await store.save('a', at(1))
    reads.length = 0
    expect(FestspielenStore.isStale((await store.get('a'))!)).toBe(false)
    expect(reads).toEqual([])
    await store.save('a', at(120))
    expect(FestspielenStore.isStale((await store.get('a'))!)).toBe(true)
    const newer = at(2)
    rows.set('a', newer) // andere Server-Instanz hat erneuert
    expect(await store.get('a')).toEqual(newer)
  })
})
