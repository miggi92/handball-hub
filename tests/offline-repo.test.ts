import { describe, expect, it, vi } from 'vitest'
import { OfflineError, OfflineTrainerRepository } from '../app/repositories/OfflineTrainerRepository'
import { PlayFormations } from '#shared'
import type { PlayRecord, ShotChartRecord, TrainerRepository } from '../app/repositories/TrainerRepository'

class MemStorage {
  map = new Map<string, string>()
  get length() {
    return this.map.size
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null
  }
  getItem(k: string) {
    return this.map.get(k) ?? null
  }
  setItem(k: string, v: string) {
    this.map.set(k, v)
  }
  removeItem(k: string) {
    this.map.delete(k)
  }
}

const netErr = () => Object.assign(new Error('TypeError: Failed to fetch'), { code: '' })
const chart = (id: string, n = 0): ShotChartRecord => ({
  id, teamId: 't1', opponent: 'Gegner A', gameId: 'g1', takenOn: null, notes: null, path: null, width: null, height: null,
  shots: Array.from({ length: n }, (_, i) => ({ id: `s${i}`, nr: '7', x: 0, y: 8, gx: 0.5, gy: 0.5, result: 'goal' as const, sevenM: false })),
  createdAt: '2026-12-20', ownerId: 'u1',
})

/** Server-Attrappe: Wurfbilder im Speicher, Netz an/aus */
function setup() {
  const net = { up: true }
  const server = new Map<string, ShotChartRecord>([['c1', chart('c1', 1)]])
  const notes = new Map<string, unknown>()
  const plays = new Map<string, PlayRecord>()
  const guard = async <T>(fn: () => T) => {
    if (!net.up) throw netErr()
    return fn()
  }
  const inner = {
    kind: 'supabase',
    currentUserId: async () => 'u1',
    listShotCharts: vi.fn((teamId: string, opp: string) => guard(() => [...server.values()].filter((c) => c.teamId === teamId && c.opponent === opp))),
    addShotChart: vi.fn((c: ShotChartRecord) => guard(() => {
      if (server.has(c.id)) throw Object.assign(new Error('duplicate key'), { code: '23505' })
      const saved = { ...c, path: null, createdAt: 'x', ownerId: 'u1' }
      server.set(c.id, saved)
      return saved
    })),
    updateShotChart: vi.fn((c: ShotChartRecord) => guard(() => {
      if (!server.has(c.id)) throw new Error('nicht gefunden')
      server.set(c.id, c)
      return c
    })),
    removeShotChart: vi.fn((c: ShotChartRecord) => guard(() => void server.delete(c.id))),
    saveGameNote: vi.fn((n: { teamId: string; gameId: string }) => guard(() => void notes.set(`${n.teamId}|${n.gameId}`, n))),
    getGameNote: vi.fn((t: string, g: string) => guard(() => notes.get(`${t}|${g}`) ?? null)),
    listPlays: vi.fn((t: string) => guard(() => [...plays.values()].filter((p) => p.teamId === t))),
    addPlay: vi.fn((p: PlayRecord) => guard(() => {
      if (plays.has(p.id)) throw Object.assign(new Error('duplicate key'), { code: '23505' })
      plays.set(p.id, p)
    })),
    updatePlay: vi.fn((p: PlayRecord) => guard(() => void plays.set(p.id, p))),
    removePlay: vi.fn((p: PlayRecord) => guard(() => void plays.delete(p.id))),
    listTeams: vi.fn(() => guard(() => [{ id: 't1' }])),
    addTeam: vi.fn(() => guard(() => ({ id: 't2' }))),
  } as unknown as TrainerRepository
  const repo = new OfflineTrainerRepository(inner, new MemStorage(), () => net.up, 50)
  return { net, server, notes, plays, inner, repo }
}

describe('OfflineTrainerRepository', () => {
  it('liefert ohne Netz den zuletzt geladenen Stand', async () => {
    const { net, repo } = setup()
    expect(await repo.listTeams()).toHaveLength(1)
    net.up = false
    expect(await repo.listTeams()).toHaveLength(1)
  })

  it('meldet ohne Netz und ohne Zwischenspeicher einen verständlichen Fehler', async () => {
    const { net, repo } = setup()
    net.up = false
    await expect(repo.listTeams()).rejects.toBeInstanceOf(OfflineError)
    await expect(repo.addTeam({} as never)).rejects.toThrow('nur mit Netz')
  })

  it('nimmt bei Zeitüberschreitung den Zwischenspeicher', async () => {
    const { inner, repo } = setup()
    await repo.listTeams()
    vi.mocked(inner.listTeams).mockImplementationOnce(() => new Promise(() => {}))
    expect(await repo.listTeams()).toHaveLength(1)
  })

  it('erfasst Wurfbilder offline und überträgt sie später (anlegen + ändern = ein Anlegen)', async () => {
    const { net, server, inner, repo } = setup()
    await repo.listShotCharts('t1', 'Gegner A')
    net.up = false
    const created = await repo.addShotChart({ teamId: 't1', opponent: 'Gegner A', gameId: 'g1', takenOn: null, notes: 'Live erfasst', width: null, height: null, shots: [] }, null)
    await repo.updateShotChart({ ...created, shots: chart('x', 3).shots })
    await repo.updateShotChart({ ...chart('c1', 2) })
    const offline = await repo.listShotCharts('t1', 'Gegner A')
    expect(offline.map((c) => [c.id === created.id ? 'neu' : c.id, c.shots.length])).toEqual([['c1', 2], ['neu', 3]])
    expect(server.size).toBe(1)

    net.up = true
    await repo.sync()
    expect(server.get(created.id)?.shots).toHaveLength(3)
    expect(server.get('c1')?.shots).toHaveLength(2)
    expect(inner.addShotChart).toHaveBeenCalledTimes(1)
    const statuses: number[] = []
    repo.onStatus((s) => statuses.push(s.pending))
    await new Promise((r) => setTimeout(r, 0))
    expect(statuses.at(-1)).toBe(0)
  })

  it('Spielzüge offline anlegen, ändern und löschen', async () => {
    const { net, plays, inner, repo } = setup()
    const play = (id: string, name: string | null = null): PlayRecord => ({ id, teamId: 't1', name, defense: '6:0', steps: PlayFormations.create('6:0'), createdAt: 'x' })
    await repo.addPlay(play('p1'))
    await repo.listPlays('t1')
    net.up = false
    await repo.addPlay(play('p2'))
    await repo.updatePlay(play('p2', 'Jugo'))
    await repo.removePlay(play('p1'))
    expect((await repo.listPlays('t1')).map((p) => [p.id, p.name])).toEqual([['p2', 'Jugo']])
    // Anlegen kam schon an, nur die Antwort ging verloren
    plays.set('p2', play('p2'))
    net.up = true
    await repo.sync()
    expect([...plays.values()].map((p) => [p.id, p.name])).toEqual([['p2', 'Jugo']])
    expect(inner.removePlay).toHaveBeenCalledTimes(1)
  })

  it('schreibt Änderungen hinter wartende Änderungen desselben Datensatzes', async () => {
    const { net, inner, repo } = setup()
    net.up = false
    const c = await repo.addShotChart({ teamId: 't1', opponent: 'Gegner A', gameId: 'g1', takenOn: null, notes: null, width: null, height: null, shots: [] }, null)
    net.up = true
    // noch nicht übertragen: das Ändern darf nicht vor dem Anlegen beim Server ankommen
    await repo.updateShotChart({ ...c, notes: 'neu' })
    expect(inner.updateShotChart).not.toHaveBeenCalled()
    await repo.sync()
    expect(inner.addShotChart).toHaveBeenCalledWith(expect.objectContaining({ id: c.id, notes: 'neu' }), null)
  })

  it('offline angelegt und wieder gelöscht: der Server merkt nichts', async () => {
    const { net, inner, repo } = setup()
    net.up = false
    const c = await repo.addShotChart({ teamId: 't1', opponent: 'Gegner A', gameId: 'g1', takenOn: null, notes: null, width: null, height: null, shots: [] }, null)
    await repo.removeShotChart(c)
    net.up = true
    await repo.sync()
    expect(inner.addShotChart).not.toHaveBeenCalled()
    expect(inner.removeShotChart).not.toHaveBeenCalled()
  })

  it('Spielnotiz: offline gespeichert, gleich wieder lesbar, später übertragen', async () => {
    const { net, notes, repo } = setup()
    net.up = false
    await repo.saveGameNote({ teamId: 't1', gameId: 'g1', rating: 4, notes: 'Abwehr stark' })
    expect(await repo.getGameNote('t1', 'g1')).toMatchObject({ rating: 4 })
    net.up = true
    await repo.sync()
    expect(notes.get('t1|g1')).toMatchObject({ notes: 'Abwehr stark' })
  })

  it('vom Server abgelehnte Änderungen bleiben mit Fehler stehen', async () => {
    const { net, inner, repo } = setup()
    net.up = false
    await repo.updateShotChart(chart('gibtsnicht'))
    net.up = true
    await repo.sync()
    let failed = 0
    repo.onStatus((s) => (failed = s.failed.length))
    await new Promise((r) => setTimeout(r, 0))
    expect(failed).toBe(1)
    expect(inner.updateShotChart).toHaveBeenCalledTimes(1)
    await repo.sync() // abgelehnte werden nicht endlos wiederholt
    expect(inner.updateShotChart).toHaveBeenCalledTimes(1)
  })

  it('erkennt ein bereits angekommenes Anlegen (doppelter Schlüssel) und ändert stattdessen', async () => {
    const { net, server, inner, repo } = setup()
    net.up = false
    const c = await repo.addShotChart({ teamId: 't1', opponent: 'Gegner A', gameId: 'g1', takenOn: null, notes: 'a', width: null, height: null, shots: [] }, null)
    server.set(c.id, c) // erster Versuch war doch angekommen
    net.up = true
    await repo.sync()
    expect(inner.updateShotChart).toHaveBeenCalledTimes(1)
  })
})
