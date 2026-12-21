import { describe, expect, it } from 'vitest'
import { GoalkeeperStats, LiveReport, ShotTimeline, type Shot } from '#shared'

let n = 0
/** Wurf: Rückraum Mitte (x 0, y 9) bzw. Linksaußen (x -9, y 1), Ziel oben links / unten rechts */
const shot = (o: Partial<Shot> = {}): Shot => ({ id: `s${n++}`, nr: '7', x: 0, y: 9, gx: 0.1, gy: 0.9, result: 'goal', sevenM: false, side: 'opp', t: 0, gk: '1', ...o })
const LA = { x: -9, y: 1 }
const lowRight = { gx: 0.9, gy: 0.1 }

describe('GoalkeeperStats', () => {
  it('zählt nur Würfe aufs Tor', () => {
    const t = GoalkeeperStats.tally([shot(), shot({ result: 'saved' }), shot({ result: 'miss' }), shot({ result: 'blocked' }), shot({ result: 'unknown' })])
    expect(t).toEqual({ faced: 2, saves: 1, goals: 1, quote: 50 })
  })

  it('je Torhüter:in, ohne Angabe zuletzt', () => {
    const list = GoalkeeperStats.byKeeper([shot(), shot({ result: 'saved' }), shot({ gk: '12', result: 'saved' }), shot({ gk: null })])
    expect(list.map((k) => [k.nr, k.faced, k.saves, k.quote])).toEqual([['1', 2, 1, 50], ['12', 1, 1, 100], ['', 1, 0, 0]])
  })

  it('findet schwache Zone und Ecke (ab 3 Würfen)', () => {
    const shots = [
      // Außen: 3 Würfe, alle drin
      ...[1, 2, 3].map(() => shot({ ...LA })),
      // Rückraum Mitte unten rechts: 3 Würfe, 2 gehalten
      shot({ ...lowRight, result: 'saved' }), shot({ ...lowRight, result: 'saved' }), shot({ ...lowRight }),
      // nur 1 Wurf: zählt nicht als Schwäche
      shot({ x: 0, y: 6.5, gx: 0.5, gy: 0.5 }),
    ]
    const [k] = GoalkeeperStats.byKeeper(shots)
    expect(k!.weakZone).toBe('LA')
    expect(k!.weakCorner).toBe('oben-links')
    expect(k!.strongCorner).toBe('unten-rechts')
    expect(k!.corners['unten-rechts']).toEqual({ faced: 3, saves: 2, goals: 1, quote: 67 })
  })

  it('7m getrennt', () => {
    const [k] = GoalkeeperStats.byKeeper([shot({ sevenM: true, result: 'saved' }), shot({ sevenM: true }), shot()])
    expect(k!.sevenM).toEqual({ faced: 2, saves: 1, goals: 1, quote: 50 })
  })
})

describe('ShotTimeline', () => {
  it('teilt in 10-Minuten-Abschnitte, Verlängerung zählt zum letzten', () => {
    const seg = ShotTimeline.segments([shot({ t: 30 }), shot({ t: 599, result: 'saved' }), shot({ t: 600 }), shot({ t: 3700 }), shot({ t: null })])
    expect(seg.map((s) => [s.label, s.shots, s.goals])).toEqual([['0–10', 2, 1], ['10–20', 1, 1], ['20–30', 0, 0], ['30–40', 0, 0], ['40–50', 0, 0], ['50–60', 1, 1]])
    expect(seg[0]!.quote).toBe(50)
  })
})

describe('LiveReport', () => {
  it('misst eigene Torhüter:innen an Gegnerwürfen und umgekehrt', () => {
    const shots = [
      shot({ side: 'own', nr: '5', gk: '16' }),
      shot({ side: 'own', nr: '5', result: 'saved', gk: '16' }),
      shot({ side: 'own', nr: '9', result: 'miss', gk: '16' }),
      shot({ side: 'opp', nr: '11', result: 'saved', gk: '1' }),
    ]
    const m = LiveReport.build({
      shots, own: 'Wir', opp: 'Die', ownGoals: 2, oppGoals: 1,
      ownRoster: new Map([['5', 'Spielerin A'], ['1', 'Torhüterin B']]),
      oppRoster: new Map([['16', 'Torhüterin C']]),
    })
    expect(m.own.tally).toMatchObject({ shots: 3, goals: 1 })
    expect(m.own.coverage).toBe(50)
    expect(m.own.players[0]).toMatchObject({ nr: '5', name: 'Spielerin A', shots: 2, goals: 1 })
    expect(m.own.keepers).toMatchObject([{ nr: '1', name: 'Torhüterin B', faced: 1, saves: 1, quote: 100 }])
    expect(m.opp.keepers).toMatchObject([{ nr: '16', name: 'Torhüterin C', faced: 2, saves: 1, quote: 50 }])
    expect(m.opp.coverage).toBe(0)
    expect(LiveReport.hasKeepers(shots)).toBe(true)
  })
})
