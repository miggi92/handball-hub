// Liest die Antworten des h4a-Livetickers (spo.handball4all.de/service/if_ticker_data.php,
// Befehle getGameInfo und getAllTickerMessages). Die Struktur ist nicht dokumentiert – daher bewusst tolerant.

export type TickerKind = 'goal' | 'sevenM' | 'sevenMMiss' | 'twoMin' | 'warning' | 'disq' | 'timeout' | 'score' | 'other'

export interface TickerEvent {
  /** Spielzeit in Sekunden */
  t: number
  text: string
  side: 'home' | 'guest' | null
  kind: TickerKind
  /** Spielstand nach der Meldung, falls bekannt */
  score: string | null
}

export interface LiveTicker {
  home: string | null
  guest: string | null
  homeScore: number | null
  guestScore: number | null
  /** Spielzeit der letzten Meldung in Sekunden */
  time: number | null
  status: string | null
  /** neueste zuerst */
  events: TickerEvent[]
}

const num = (v: unknown) => {
  const n = Number(String(v ?? '').trim())
  return String(v ?? '').trim() !== '' && Number.isFinite(n) ? n : null
}
const str = (v: unknown) => (typeof v === 'string' && v.trim() ? v.trim() : null)

export class TickerParser {
  static parse(info: unknown, messages: unknown): LiveTicker {
    const i = (info && typeof info === 'object' ? info : {}) as Record<string, any>
    const events = (Array.isArray(messages) ? messages : [])
      .map((m) => TickerParser.event(m))
      .filter((e): e is TickerEvent => !!e)
      .sort((a, b) => b.t - a.t)
    const last = events.find((e) => e.score)
    const [hs, gs] = last?.score?.split(':').map(Number) ?? []
    return {
      home: str(i.home?.name) ?? str(i.team_home?.club) ?? str(i.home_team) ?? null,
      guest: str(i.guest?.name) ?? str(i.team_guest?.club) ?? str(i.guest_team) ?? null,
      homeScore: num(i.home_score) ?? hs ?? null,
      guestScore: num(i.guest_score) ?? gs ?? null,
      time: events[0]?.t ?? num(i.game_time),
      status: str(i.status_description),
      events,
    }
  }

  static event(m: unknown): TickerEvent | null {
    if (!m || typeof m !== 'object') return null
    const r = m as Record<string, unknown>
    const text = str(r.message)
    const t = num(r.game_time)
    if (!text || t == null) return null
    const h = num(r.home_score)
    const g = num(r.guest_score)
    const inline = text.match(/(\d{1,2})\s*:\s*(\d{1,2})/)
    const score = h != null && g != null ? `${h}:${g}` : inline ? `${inline[1]}:${inline[2]}` : null
    return { t, text, side: TickerParser.side(text), kind: TickerParser.kind(text), score }
  }

  static side(text: string): 'home' | 'guest' | null {
    if (/Heimmannschaft/i.test(text)) return 'home'
    if (/Gastmannschaft/i.test(text)) return 'guest'
    return null
  }

  static kind(text: string): TickerKind {
    const t = text.toLowerCase()
    if (t.includes('auszeit')) return 'timeout'
    if (t.includes('disqual') || t.includes('rote karte')) return 'disq'
    if (t.includes('2-min') || t.includes('2 min') || t.includes('zeitstrafe')) return 'twoMin'
    if (t.includes('verwarnung') || t.includes('gelbe karte')) return 'warning'
    if (t.includes('7m') || t.includes('7-m') || t.includes('siebenmeter')) return /verworfen|kein tor|gehalten|fehlwurf/.test(t) ? 'sevenMMiss' : 'sevenM'
    if (t.startsWith('tor')) return 'goal'
    if (t.startsWith('spielstand')) return 'score'
    return 'other'
  }
}
