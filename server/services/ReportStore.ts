import type { SupabaseClient } from '@supabase/supabase-js'
import type { ParsedReport, TeamLabels } from '#shared'
import type { H4aClient } from './H4aClient'

/**
 * Dauerhafter Cache für geparste Spielberichte: Speicher → Supabase (h4a_reports) → handball4all.
 * Berichte ändern sich nach dem Spiel nicht mehr. Bei Parser-Änderungen PARSER_VERSION erhöhen.
 */
export class ReportStore {
  static readonly PARSER_VERSION = 1
  private static readonly memory = new Map<string, ParsedReport>()

  constructor(
    private readonly client: H4aClient,
    private readonly db: SupabaseClient | null,
  ) {}

  async get(sGID: string, labels: TeamLabels = {}): Promise<ParsedReport | null> {
    const cached = ReportStore.memory.get(sGID) ?? (await this.fromDb(sGID))
    if (cached) return cached
    const report = await this.client.report(sGID, labels)
    if (report) await this.save(sGID, report)
    return report
  }

  /** Viele Berichte mit begrenzter Parallelität (schont handball4all). Fehler werden übersprungen. */
  async getMany(items: { sGID: string; labels: TeamLabels }[], concurrency = 4) {
    await this.preload(items.map((i) => i.sGID))
    const out = new Map<string, ParsedReport>()
    const queue = [...items]
    const worker = async () => {
      for (let it = queue.shift(); it; it = queue.shift()) {
        try {
          const r = await this.get(it.sGID, it.labels)
          if (r) out.set(it.sGID, r)
        } catch (e) {
          console.warn(`Spielbericht ${it.sGID}: ${(e as Error).message}`)
        }
      }
    }
    await Promise.all(Array.from({ length: concurrency }, worker))
    return out
  }

  /** Gespeicherte Berichte gesammelt lesen statt einzeln (eine Abfrage je 50 Berichte) */
  private async preload(sGIDs: string[]) {
    if (!this.db) return
    const missing = [...new Set(sGIDs)].filter((id) => !ReportStore.memory.has(id))
    const chunks = Array.from({ length: Math.ceil(missing.length / 50) }, (_, i) => missing.slice(i * 50, (i + 1) * 50))
    await Promise.all(
      chunks.map(async (ids) => {
        const { data } = await this.db!.from('h4a_reports').select('sgid, data').in('sgid', ids).eq('parser_version', ReportStore.PARSER_VERSION)
        for (const row of data ?? []) ReportStore.memory.set(String(row.sgid), row.data as ParsedReport)
      }),
    )
  }

  private async fromDb(sGID: string) {
    if (!this.db) return null
    const { data } = await this.db.from('h4a_reports').select('data, parser_version').eq('sgid', sGID).maybeSingle()
    if (!data || data.parser_version !== ReportStore.PARSER_VERSION) return null
    ReportStore.memory.set(sGID, data.data as ParsedReport)
    return data.data as ParsedReport
  }

  private async save(sGID: string, report: ParsedReport) {
    ReportStore.memory.set(sGID, report)
    if (!this.db) return
    const { error } = await this.db
      .from('h4a_reports')
      .upsert({ sgid: sGID, parser_version: ReportStore.PARSER_VERSION, data: report, fetched_at: new Date().toISOString() })
    if (error) console.warn(`Bericht ${sGID} nicht gespeichert: ${error.message}`)
  }
}
