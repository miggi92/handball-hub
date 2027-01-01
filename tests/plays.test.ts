import { describe, expect, it } from 'vitest'
import { PlayAdvisor, PlayFormations, PlayNarrator, PlayPath, PlayReader, PlaySides, PlaySteps, PlayTemplates, PlayText, type Defense, type PlayStep } from '#shared'

/** Aktionen wie in der App antippen: [Spieler, Aktion] */
function tap(defense: Defense, taps: [string, string][]) {
  let state = { steps: PlayFormations.create(defense), at: 1 }
  for (const [id, key] of taps) {
    const action = new PlayAdvisor(state.steps[state.at]!, defense).actions(id).find((a) => a.key === key)
    if (!action) throw new Error(`${id}: ${key} nicht angeboten`)
    state = PlaySteps.act(state.steps, state.at, id, action)!
  }
  return state
}
const texts = (steps: PlayStep[]) => steps.map((_, i) => PlayNarrator.step(steps, i))

describe('Spielzüge: nur antippen', () => {
  it('Kreuzung mit Sperre: Schritte, Ansagen und Name entstehen von selbst', () => {
    const { steps } = tap('6:0', [['RM', 'left'], ['RL', 'cross'], ['KM', 'screen-in'], ['RL', 'push'], ['RL', 'shot']])
    expect(texts(steps)).toEqual([
      'RM hat den Ball',
      'RM zieht mit Ball nach links',
      'RL kreuzt hinter RM und bekommt den Ball, KM sperrt',
      'RL stößt',
      'Wurf RL aus dem Rückraum',
    ])
    expect(PlayNarrator.name(steps, '6:0')).toBe('Kreuzung RM/RL + Sperre KM, Wurf RL')
  })
  it('Einläufer', () => {
    const { steps } = tap('6:0', [['RL', 'pass'], ['LA', 'circle'], ['RM', 'pass'], ['LA', 'pass'], ['LA', 'shot']])
    expect(texts(steps).slice(1)).toEqual(['LA läuft ein, Pass auf RL', 'Pass auf RM', 'Pass auf LA', 'Wurf LA vom Kreis'])
    expect(PlayNarrator.name(steps, '6:0')).toBe('Einläufer LA, Wurf LA')
  })
  it('Jugo des Trainers: Kreuzung ohne Ball, Rückpass von der anderen Seite', () => {
    const { steps, defense } = PlayTemplates.create('jugo')
    expect(texts(steps)).toEqual([
      'RM hat den Ball, KM sperrt',
      'RM zieht mit Ball nach links',
      'RL holt Anlauf, Pass auf RR',
      'RL kreuzt ohne Ball hinter RM, Pass auf RL',
      'Wurf RL aus dem Rückraum',
    ])
    expect(PlayNarrator.name(steps, defense)).toBe('Jugo, Wurf RL')
  })
  it('Jugo nur mit Antippen, auf beiden Seiten', () => {
    const left = tap('6:0', [['RM', 'left'], ['RR', 'pass'], ['RL', 'switch'], ['RL', 'pass'], ['RL', 'shot']])
    expect(PlayNarrator.name(left.steps, '6:0')).toBe('Jugo, Wurf RL')
    expect(left.steps).toHaveLength(5)
    const right = tap('6:0', [['RM', 'right'], ['RL', 'pass'], ['RR', 'switch'], ['RR', 'pass'], ['RR', 'shot']])
    expect(PlayNarrator.name(right.steps, '6:0')).toBe('Jugo, Wurf RR')
  })
  it('hoher Einläufer nur mit Antippen', () => {
    const { steps } = tap('6:0', [['RR', 'pass'], ['LA', 'high'], ['LA', 'circle'], ['LA', 'pass'], ['LA', 'shot']])
    expect(texts(steps).slice(1)).toEqual(['LA kommt hoch, Pass auf RR', 'LA läuft ein, Pass auf LA', 'Wurf LA vom Kreis'])
    expect(PlayNarrator.name(steps, '6:0')).toBe('Hoher Einläufer LA, Wurf LA')
    expect(steps[1]!.p.LA![1]).toBeGreaterThan(13)
  })
  it('Kreuzung ohne Ball ohne Rückpass ist kein Jugo', () => {
    const { steps } = tap('6:0', [['RR', 'pass'], ['RL', 'switch'], ['RR', 'shot']])
    expect(PlayNarrator.name(steps, '6:0')).toBe('Kreuzung RM/RL, Wurf RR')
  })
  it('Wurf von außen', () => {
    const { steps } = tap('5:1', [['RA', 'pass'], ['RA', 'shot']])
    expect(texts(steps).at(-1)).toBe('Wurf RA von außen')
    expect(PlayNarrator.name(steps, '5:1')).toBe('Spielzug gegen 5:1, Wurf RA')
  })
  it('eigene Texte haben Vorrang', () => {
    const { steps } = tap('6:0', [['RL', 'pass']])
    expect(PlayNarrator.step(PlaySteps.note(steps, 1, 'Auftakt'), 1)).toBe('Auftakt')
    expect(PlayNarrator.title({ name: 'Jugo', defense: '6:0', steps })).toBe('Jugo')
  })
})

describe('PlayTemplates', () => {
  const names = (side: 'links' | 'rechts') => PlayTemplates.LIST.map((t) => { const c = PlayTemplates.create(t.key); return PlayNarrator.name(PlaySides.view(c, side === 'rechts'), c.defense) })
  it('Namen entstehen automatisch, auf beiden Seiten', () => {
    expect(names('links')).toEqual([
      'Jugo, Wurf RL',
      'Jugo, Wurf RM',
      'Jugo, Wurf RM',
      'Jugo + Sperre KM, Wurf KM',
      'Kreuzung RM/RL + Sperre KM, Wurf RL',
      'Doppelkreuzung RM/RL/RR + Sperre KM, Wurf RR',
      'Einläufer LA, Wurf RR',
      'Hoher Einläufer LA + Sperre KM, Wurf LA',
      'Übergang RM, Wurf RM',
      'Absetzen KM, Wurf KM',
    ])
    expect(names('rechts')[0]).toBe('Jugo, Wurf RR')
    expect(names('rechts')[7]).toBe('Hoher Einläufer RA + Sperre KM, Wurf RA')
  })
  it.each(PlayTemplates.LIST.map((t) => t.key))('%s: jeder Schritt hat eine Ansage, niemand steht im Torraum oder auf einem anderen', (key) => {
    const { steps } = PlayTemplates.create(key)
    steps.forEach((s, i) => {
      expect(PlayNarrator.auto(steps, i)).not.toBe('')
      const own = PlayFormations.ATTACKERS.map((a) => s.p[a]!)
      own.forEach((q, k) => {
        expect(PlayReader.toGoal(q)).toBeGreaterThan(6)
        for (const o of [...own.slice(k + 1), ...PlayReader.defenders(s)]) expect(PlayReader.distance(q, o), `Schritt ${i}, ${PlayFormations.ATTACKERS[k]}`).toBeGreaterThan(1.3)
      })
    })
    expect(steps.at(-1)!.b).toBe('tor')
    expect(PlayText.read(PlayText.write({ name: '', steps })).steps).toEqual(steps)
    expect(PlaySides.mirror(PlaySides.mirror(steps))).toEqual(steps)
  })
})

describe('PlayAdvisor', () => {
  it.each(PlayFormations.DEFENSES)('%s: Vorschläge liegen im Feld, außerhalb des Torraums und nicht auf Mitspielern', (defense) => {
    const step = PlayFormations.start(defense)
    for (const holder of PlayFormations.ATTACKERS) {
      const s = { ...step, b: holder }
      for (const id of PlayFormations.ATTACKERS) {
        const actions = new PlayAdvisor(s, defense).actions(id)
        expect(actions.length).toBeGreaterThan(1)
        expect(new Set(actions.map((a) => a.key)).size).toBe(actions.length)
        for (const a of actions.filter((a) => a.pos)) {
          expect(Math.abs(a.pos![0])).toBeLessThanOrEqual(10)
          expect(PlayReader.toGoal(a.pos!), `${id} ${a.key}`).toBeGreaterThan(6)
          for (const o of PlayFormations.ATTACKERS) if (o !== id) expect(PlayReader.distance(a.pos!, s.p[o]!), `${holder}: ${id} ${a.key} auf ${o}`).toBeGreaterThan(1)
        }
      }
    }
  })
  it('Abwehr und Ball im Tor: keine Vorschläge', () => {
    const s = PlayFormations.start('6:0')
    expect(new PlayAdvisor(s, '6:0').actions('D1')).toEqual([])
    expect(new PlayAdvisor({ ...s, b: 'tor' }, '6:0').actions('RM')).toEqual([])
  })
})

describe('PlaySteps', () => {
  const start = () => PlayFormations.create('6:0')
  it('lässt die alten Schritte unverändert', () => {
    const steps = start()
    const copy = JSON.parse(JSON.stringify(steps))
    PlaySteps.ball(PlaySteps.move(steps, 1, 'RM', [1, 9]), 1, 'RL')
    expect(steps).toEqual(copy)
  })
  it('spätere Schritte ziehen mit, bis der Spieler dort selbst läuft', () => {
    let s = PlaySteps.add(PlaySteps.add(start(), 1)!, 2)!
    s = PlaySteps.move(s, 3, 'RM', [5, 9])
    s = PlaySteps.move(s, 1, 'RM', [-2, 9])
    expect(s.map((x) => x.p.RM)).toEqual([[0, 11.8], [-2, 9], [-2, 9], [5, 9]])
  })
  it('nach dem Wurf geht es nicht weiter, der Abschluss lässt sich aber ändern', () => {
    const s = PlaySteps.ball(start(), 1, 'tor')
    expect(PlaySteps.add(s, 1)).toBeNull()
    expect(PlaySteps.act(s, 1, 'RL', { key: 'x', label: '', pos: [0, 9] })).toBeNull()
    expect(PlaySteps.act(s, 1, 'RL', { key: 'pass', label: '', ball: 'RL' })!.steps[1]!.b).toBe('RL')
  })
  it('Start bleibt beim Löschen', () => {
    expect(PlaySteps.remove(start(), 0)).toHaveLength(2)
    expect(PlaySteps.remove(start(), 1)).toHaveLength(1)
  })
})

describe('PlaySides', () => {
  it.each(PlayTemplates.LIST.map((t) => t.key))('%s: Seite erkannt, gespiegelt die andere', (key) => {
    const { steps } = PlayTemplates.create(key)
    expect(PlaySides.of(steps)).toBe('links')
    expect(PlaySides.of(PlaySides.mirror(steps))).toBe('rechts')
  })
  it('ohne Läufe zählt der erste Pass nach außen', () => {
    expect(PlaySides.of(tap('6:0', [['RR', 'pass']]).steps)).toBe('rechts')
    expect(PlaySides.of(PlayFormations.create('6:0'))).toBe('links')
  })
  it('tauscht Seiten in eigenen Texten, zweimal ergibt das Original', () => {
    const t = 'RL stößt nach links, Links bleibt LA, rechte Seite recht ruhig, RM wartet'
    expect(PlaySides.text(t)).toBe('RR stößt nach rechts, Rechts bleibt RA, linke Seite recht ruhig, RM wartet')
    expect(PlaySides.text(PlaySides.text(t))).toBe(t)
    const steps = PlaySteps.note(PlayTemplates.create('jugo').steps, 2, t)
    expect(PlaySides.mirror(PlaySides.mirror(steps))).toEqual(steps)
  })
  it('eigene Version hat Vorrang und wird mitkopiert', () => {
    const { steps } = PlayTemplates.create('jugo')
    const otherSteps = PlaySides.mirror(steps).slice(0, 3)
    expect(PlaySides.view({ steps, otherSteps }, true)).toBe(otherSteps)
    expect(PlaySides.view({ steps, otherSteps: null }, true)).toEqual(PlaySides.mirror(steps))
    expect(PlayText.read(PlayText.write({ name: 'x', steps, otherSteps })).otherSteps).toEqual(otherSteps)
  })
})

describe('Bögen', () => {
  it('Weg geht durch den gezogenen Punkt und endet am Ziel', () => {
    const bend = PlayPath.bendThrough([0, 10], [4, 10], [2, 12])!
    const path = new PlayPath([0, 10], [4, 10], bend)
    expect([path.at(0), path.at(0.5), path.at(1)]).toEqual([[0, 10], [2, 12], [4, 10]])
    expect(PlayPath.bendThrough([0, 10], [4, 10], [2, 10.2])).toBeNull()
  })
  it('Pfeil endet vor der Figur, zu kurze Wege haben keinen', () => {
    const end = new PlayPath([0, 10], [4, 10], [0, 2]).arrow(1)!.line.split(' ').slice(-2).map(Number)
    expect(Math.hypot(end[0]! - 4, end[1]! - 10)).toBeCloseTo(1, 1)
    expect(new PlayPath([0, 10], [1, 10]).arrow(1)).toBeNull()
  })
  it('biegen, gerade machen, spiegeln, kopieren', () => {
    const s = PlaySteps.bend(PlaySteps.move(PlayFormations.create('6:0'), 1, 'RL', [0, 11]), 1, 'RL', [0.5, 1])
    expect(PlaySides.mirror(s)[1]!.c).toEqual({ RR: [-0.5, 1] })
    expect(PlayText.read(PlayText.write({ name: 'x', steps: s })).steps).toEqual(s)
    expect(PlaySteps.add(s, 1)![2]!.c).toBeUndefined()
    expect('c' in PlaySteps.bend(s, 1, 'RL', null)[1]!).toBe(false)
  })
  it('Kreuzen und hoch kommen schlägt die App als Bogen vor', () => {
    const { steps } = tap('6:0', [['RR', 'pass'], ['LA', 'high']])
    expect(steps[1]!.c?.LA).toBeDefined()
    expect(tap('6:0', [['RL', 'cross']]).steps[1]!.c?.RL).toBeDefined()
  })
})

describe('PlayText', () => {
  const steps = PlayFormations.create('3:2:1')
  it('hin und zurück, auch mit Text drumherum', () => {
    expect(PlayText.read(`Hier: ${PlayText.write({ name: 'Jugo', steps })} ok?`)).toEqual({ name: 'Jugo', defense: '3:2:1', steps })
  })
  it.each(PlayFormations.DEFENSES)('erkennt die Abwehr %s', (d) => expect(PlayFormations.guess(PlayFormations.start(d))).toBe(d))
  it('weist Unsinn ab', () => {
    const bad = (o: unknown) => () => PlayText.read(`${PlayText.PREFIX} ${JSON.stringify(o)}`)
    expect(() => PlayText.read('hallo')).toThrow('kein kopierter')
    expect(bad({ steps: [] })).toThrow()
    expect(bad({ steps: [{ p: { LA: [1, 2] }, b: 'RM' }] })).toThrow()
    expect(bad({ steps: [{ ...steps[0], b: ['x', 1] }] })).toThrow()
    const odd = PlayText.read(`${PlayText.PREFIX} ${JSON.stringify({ steps: [{ ...steps[0], p: { ...steps[0]!.p, LA: [99, -5], '<b>': [0, 0] } }] })}`)
    expect(odd.steps[0]!.p.LA).toEqual([10, 0.4])
    expect(odd.steps[0]!.p['<b>']).toBeUndefined()
  })
})
