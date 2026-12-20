import { extractText } from 'unpdf'
import { LeagueMapper, ReportParser, TickerParser, type LiveTicker, type League, type LeagueInfo, type Org, type ParsedReport, type TeamLabels } from '#shared'

/**
 * HTTP-Client für die öffentliche handball4all-Schnittstelle.
 * Erlaubte Kommandos laut Server: po, pcu, pgy, ps, cs, gs, gi, refSL (siehe .agents/h4a-datenquelle.md).
 */
export class H4aClient {
  static readonly API = 'https://spo.handball4all.de/service/if_g_json.php'
  static readonly REPORT = 'https://spo.handball4all.de/misc/sboPublicReports.php?sGID='
  static readonly TICKER = 'https://spo.handball4all.de/service/if_ticker_data.php'

  constructor(
    private readonly userAgent = 'Trainerbank/1.0',
    private readonly tries = 3,
  ) {}

  async orgs(og: number): Promise<Org[]> {
    return LeagueMapper.orgs(await this.command({ cmd: 'po', og }))
  }

  async leagues(og: number, district?: number): Promise<LeagueInfo[]> {
    return LeagueMapper.leagues(await this.command({ cmd: 'po', og, o: district }))
  }

  async league(og: number, id: number): Promise<League> {
    return LeagueMapper.league(await this.command({ cmd: 'ps', og, cl: id, ca: 1 }), og, id)
  }

  /** Liveticker eines laufenden Spiels (Token aus dem Spielplan, nur solange das Spiel live ist) */
  async ticker(token: string): Promise<LiveTicker> {
    const call = (cmd: string) => this.fetch(`${H4aClient.TICKER}?token=${encodeURIComponent(token)}&cmd=${cmd}`, 'json', 'POST')
    const [info, messages] = await Promise.all([call('getGameInfo'), call('getAllTickerMessages')])
    return TickerParser.parse(info, messages)
  }

  /** Lädt das Spielbericht-PDF und parst es; null, wenn (noch) kein Bericht existiert. */
  async report(sGID: string, labels: TeamLabels = {}): Promise<ParsedReport | null> {
    const bytes = await this.fetch(H4aClient.REPORT + encodeURIComponent(sGID), 'bytes')
    if (String.fromCharCode(...bytes.slice(0, 4)) !== '%PDF') return null
    const { text } = await extractText(bytes, { mergePages: true })
    return ReportParser.parse(text as string, labels)
  }

  private async command(params: Record<string, string | number | undefined>) {
    const q = new URLSearchParams()
    for (const [k, v] of Object.entries(params)) if (v !== undefined && v !== '') q.set(k, String(v))
    const [data] = await this.fetch(`${H4aClient.API}?${q}`, 'json')
    if (data?.error?.length) throw createError({ statusCode: 502, statusMessage: `handball4all: ${data.error[0]}` })
    return data
  }

  private async fetch(url: string, as: 'json', method?: 'GET' | 'POST'): Promise<any>
  private async fetch(url: string, as: 'bytes'): Promise<Uint8Array>
  private async fetch(url: string, as: 'json' | 'bytes', method: 'GET' | 'POST' = 'GET') {
    for (let i = 1; ; i++) {
      try {
        const res = await fetch(url, { method, headers: { 'User-Agent': this.userAgent } })
        if (!res.ok) throw new Error(`HTTP ${res.status}`)
        return as === 'json' ? await res.json() : new Uint8Array(await res.arrayBuffer())
      } catch (e) {
        if (i >= this.tries)
          throw createError({ statusCode: 502, statusMessage: `handball4all nicht erreichbar (${(e as Error).message})` })
        await new Promise((r) => setTimeout(r, 500 * i))
      }
    }
  }
}
