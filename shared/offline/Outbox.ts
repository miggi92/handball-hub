// Warteschlange für Änderungen, die ohne Netz gemacht wurden. Je Datensatz (kind + key) gibt es höchstens einen Eintrag:
// spätere Änderungen ersetzen frühere, Löschen eines offline angelegten Datensatzes hebt beides auf.
// Der Zustand ist ein schlichtes Array, damit er im Browser gespeichert werden kann.

export type OutboxOp = 'put' | 'delete'

export interface OutboxEntry<T = unknown> {
  kind: string
  key: string
  op: OutboxOp
  data: T
  /** offline neu angelegt (auf dem Server noch nicht vorhanden) */
  created: boolean
  /** Änderungszähler: Bestätigung nach dem Senden gilt nur, wenn sich der Eintrag inzwischen nicht geändert hat */
  v: number
  tries: number
  error: string | null
}

export class Outbox {
  private list: OutboxEntry[]
  private counter: number

  constructor(entries: OutboxEntry[] = []) {
    this.list = entries.map((e) => ({ ...e }))
    this.counter = Math.max(0, ...this.list.map((e) => e.v))
  }

  get entries(): readonly OutboxEntry[] {
    return this.list
  }

  get size() {
    return this.list.length
  }

  find(kind: string, key: string) {
    return this.list.find((e) => e.kind === kind && e.key === key)
  }

  /** Anlegen oder Ändern */
  put<T>(kind: string, key: string, data: T, opts: { created?: boolean } = {}) {
    const v = ++this.counter
    const old = this.find(kind, key)
    if (!old) {
      this.list.push({ kind, key, op: 'put', data, created: !!opts.created, v, tries: 0, error: null })
    } else {
      Object.assign(old, { op: 'put', data, created: old.op === 'put' && (old.created || !!opts.created), v, tries: 0, error: null })
    }
  }

  /** Löschen; data = was der Server zum Löschen braucht */
  delete<T>(kind: string, key: string, data: T) {
    const old = this.find(kind, key)
    if (old?.op === 'put' && old.created) {
      this.list = this.list.filter((e) => e !== old)
      return
    }
    const v = ++this.counter
    if (old) Object.assign(old, { op: 'delete', data, created: false, v, tries: 0, error: null })
    else this.list.push({ kind, key, op: 'delete', data, created: false, v, tries: 0, error: null })
  }

  /** Eintrag wurde übertragen. Hat er sich währenddessen geändert, bleibt er stehen (ist dann aber nicht mehr neu). */
  ack(entry: Pick<OutboxEntry, 'kind' | 'key' | 'v'>) {
    const cur = this.find(entry.kind, entry.key)
    if (!cur) return
    if (cur.v === entry.v) this.list = this.list.filter((e) => e !== cur)
    else cur.created = false
  }

  /** Übertragen fehlgeschlagen (z. B. Rechte fehlen) */
  fail(entry: Pick<OutboxEntry, 'kind' | 'key' | 'v'>, message: string) {
    const cur = this.find(entry.kind, entry.key)
    if (!cur || cur.v !== entry.v) return
    cur.tries++
    cur.error = message
  }

  /** abgelehnten Eintrag erneut versuchen lassen */
  reset(kind: string, key: string) {
    const cur = this.find(kind, key)
    if (cur) Object.assign(cur, { tries: 0, error: null })
  }

  /** Eintrag verwerfen */
  drop(kind: string, key: string) {
    this.list = this.list.filter((e) => !(e.kind === kind && e.key === key))
  }

  /**
   * Ausstehende Änderungen auf geladene Daten anwenden (Server-Stand oder Zwischenspeicher).
   * belongs: gehört ein offline angelegter/geänderter Datensatz in diese Liste?
   */
  overlay<T>(items: T[], kind: string, keyOf: (item: T) => string, belongs: (item: T) => boolean = () => true): T[] {
    const mine = this.list.filter((e) => e.kind === kind)
    if (!mine.length) return items
    const byKey = new Map(mine.map((e) => [e.key, e]))
    const out: T[] = []
    for (const item of items) {
      const e = byKey.get(keyOf(item))
      if (!e) out.push(item)
      else if (e.op === 'put' && belongs(e.data as T)) out.push(e.data as T)
      byKey.delete(keyOf(item))
    }
    for (const e of byKey.values()) if (e.op === 'put' && belongs(e.data as T)) out.push(e.data as T)
    return out
  }

  toJSON(): OutboxEntry[] {
    return this.list.map((e) => ({ ...e }))
  }
}
