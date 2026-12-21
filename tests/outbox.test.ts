import { describe, expect, it } from 'vitest'
import { Outbox } from '#shared'

type Item = { id: string; team: string; n: number }
const item = (id: string, n = 0, team = 't1'): Item => ({ id, team, n })

describe('Outbox', () => {
  it('fasst Änderungen am selben Datensatz zusammen', () => {
    const o = new Outbox()
    o.put('chart', 'a', item('a', 1), { created: true })
    o.put('chart', 'a', item('a', 2))
    expect(o.size).toBe(1)
    expect(o.find('chart', 'a')).toMatchObject({ op: 'put', created: true, data: { n: 2 } })
  })

  it('Löschen eines offline angelegten Datensatzes hebt beides auf', () => {
    const o = new Outbox()
    o.put('chart', 'a', item('a'), { created: true })
    o.delete('chart', 'a', item('a'))
    expect(o.size).toBe(0)
  })

  it('Löschen nach Ändern eines vorhandenen Datensatzes bleibt ein Löschen', () => {
    const o = new Outbox()
    o.put('chart', 'a', item('a', 1))
    o.delete('chart', 'a', item('a'))
    expect(o.find('chart', 'a')).toMatchObject({ op: 'delete', created: false })
    // erneut anlegen nach dem Löschen: ist auf dem Server dann ein Neuanlegen, aber kein "created" (sonst ginge das Löschen verloren)
    o.put('chart', 'a', item('a', 3), { created: true })
    expect(o.find('chart', 'a')).toMatchObject({ op: 'put', created: false })
  })

  it('ack entfernt nur unveränderte Einträge', () => {
    const o = new Outbox()
    o.put('note', 'x', { r: 1 }, { created: true })
    const sent = { ...o.find('note', 'x')! }
    o.put('note', 'x', { r: 2 })
    o.ack(sent)
    expect(o.find('note', 'x')).toMatchObject({ data: { r: 2 }, created: false })
    o.ack(o.find('note', 'x')!)
    expect(o.size).toBe(0)
  })

  it('fail merkt Fehler, eine neue Änderung setzt ihn zurück', () => {
    const o = new Outbox()
    o.put('note', 'x', 1)
    o.fail(o.find('note', 'x')!, 'keine Rechte')
    expect(o.find('note', 'x')).toMatchObject({ tries: 1, error: 'keine Rechte' })
    o.put('note', 'x', 2)
    expect(o.find('note', 'x')).toMatchObject({ tries: 0, error: null })
  })

  it('overlay wendet Änderungen, Neues und Gelöschtes an', () => {
    const o = new Outbox()
    o.put('chart', 'b', item('b', 9))
    o.delete('chart', 'c', item('c'))
    o.put('chart', 'd', item('d', 1), { created: true })
    o.put('chart', 'e', item('e', 1, 't2'), { created: true })
    const res = o.overlay([item('a'), item('b'), item('c')], 'chart', (i) => i.id, (i) => i.team === 't1')
    expect(res.map((i) => `${i.id}${i.n}`)).toEqual(['a0', 'b9', 'd1'])
  })

  it('übersteht Speichern und Laden (Zähler läuft weiter)', () => {
    const o = new Outbox()
    o.put('note', 'x', 1)
    const copy = new Outbox(JSON.parse(JSON.stringify(o)))
    const sent = { ...copy.find('note', 'x')! }
    copy.put('note', 'x', 2)
    copy.ack(sent)
    expect(copy.size).toBe(1)
  })
})
