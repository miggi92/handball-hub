import type { EventType, GameEvent, Side, TeamLabels, TeamSheet } from '../types'
import { nameKey, toSeconds } from '../util'

interface RawEvent {
  t: number
  score: [number, number] | null
  action: string
  who: string | null
  nr: string | null
  team: string | null
  line: string
}

/**
 * Liest den Spielverlauf ("11:18:17 01:45 0:1 Tor durch Emma Muster (4, Bottwar SG 2)")
 * und ordnet jedes Ereignis Heim oder Gast zu.
 */
export class EventParser {
  private static readonly LINE = /^(\d{1,2}:\d{2}:\d{2})\s+(\d{1,3}:\d{2})\s+(?:(\d{1,3}):(\d{1,3})\s+)?(.+)$/
  private static readonly BY_PLAYER = /^(.*?)\s+(?:durch|für)\s+(.+)\s+\(([A-E]|\d{1,3}),\s*([^()]+)\)$/
  private static readonly BY_OFFICIAL = /^(.*?)\s+für\s+Offizielle[rn]?\s+([A-E]),\s*(.+)$/
  private static readonly TIMEOUT = /^Auszeit\s+(.+)$/

  constructor(
    private readonly home: TeamSheet,
    private readonly guest: TeamSheet,
    private readonly labels: TeamLabels = {},
  ) {}

  parse(lines: string[]): GameEvent[] {
    const raw = lines.map((l) => this.parseLine(l)).filter((e): e is RawEvent => !!e)
    const sides = this.resolveLabels(raw)
    const events: GameEvent[] = raw.map((r) => ({
      t: r.t,
      type: r.action === 'Auszeit' ? 'timeout' : EventParser.classify(r.action),
      side: this.sideOf(r.team, sides),
      nr: r.nr,
      name: r.who,
      score: r.score,
      raw: r.line,
    }))
    EventParser.fillSidesFromScore(events)
    return events
  }

  static classify(action: string): EventType {
    if (/^7m-Tor$/i.test(action)) return '7m-goal'
    if (/^7m,?\s*KEIN Tor$/i.test(action)) return '7m-miss'
    if (/^Tor$/i.test(action)) return 'goal'
    if (/^Verwarnung/i.test(action)) return 'warning'
    if (/^2-?min/i.test(action)) return '2min'
    if (/^Disqualifikation/i.test(action)) return 'disq'
    return 'other'
  }

  private parseLine(line: string): RawEvent | null {
    const m = EventParser.LINE.exec(line)
    if (!m) return null
    const t = toSeconds(m[2]!)
    const score: [number, number] | null = m[3] != null ? [Number(m[3]), Number(m[4])] : null
    const body = m[5]!.trim()
    const p = EventParser.BY_PLAYER.exec(body)
    if (p) return { t, score, action: p[1]!.trim(), who: p[2]!.trim(), nr: p[3]!, team: p[4]!.trim(), line: body }
    const o = EventParser.BY_OFFICIAL.exec(body)
    if (o) return { t, score, action: o[1]!.trim(), who: `Offizielle/r ${o[2]}`, nr: o[2]!, team: o[3]!.trim(), line: body }
    const to = EventParser.TIMEOUT.exec(body)
    return { t, score, action: to ? 'Auszeit' : body, who: null, nr: null, team: to ? to[1]!.trim() : null, line: body }
  }

  /** Teambezeichnung im Spielverlauf -> Seite. Erst über Kurznamen, dann über Spieler im Kader. */
  private resolveLabels(raw: RawEvent[]) {
    const sides = new Map<string, Side>()
    if (this.labels.home) sides.set(this.labels.home.trim(), 'home')
    if (this.labels.guest) sides.set(this.labels.guest.trim(), 'guest')
    for (const r of raw) {
      if (!r.team || sides.has(r.team) || !r.who) continue
      const h = this.inRoster(this.home, r.nr, r.who)
      const g = this.inRoster(this.guest, r.nr, r.who)
      if (h !== g) sides.set(r.team, h ? 'home' : 'guest')
    }
    return sides
  }

  private inRoster(sheet: TeamSheet, nr: string | null, who: string) {
    return sheet.players.some((p) => p.nr === nr && nameKey(p.name) === nameKey(who))
  }

  private sideOf(team: string | null, sides: Map<string, Side>): Side | null {
    if (!team) return null
    if (sides.has(team)) return sides.get(team)!
    // "Handballregion Bottwar SG 2" endet auf "Bottwar SG 2"
    const related = (a: string, b: string) => a === b || a.endsWith(b) || b.endsWith(a)
    for (const [label, side] of sides) if (related(team, label)) return side
    if (related(team, this.home.name)) return 'home'
    if (related(team, this.guest.name)) return 'guest'
    return null
  }

  /** Fallback für Tore: Seite aus der Änderung des Spielstands */
  private static fillSidesFromScore(events: GameEvent[]) {
    let prev: [number, number] = [0, 0]
    for (const e of events) {
      if (!e.score) continue
      if (!e.side) e.side = e.score[0] > prev[0] ? 'home' : e.score[1] > prev[1] ? 'guest' : null
      prev = e.score
    }
  }
}
