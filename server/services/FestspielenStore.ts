import type { SupabaseClient } from '@supabase/supabase-js'
import type { FestspielenData } from './FestspielenSource'

/**
 * Dauerhafter Speicher für ermittelte Festspiel-Daten: Speicher → Supabase (festspielen_cache).
 * Ohne Secret Key (oder ohne Tabelle) bleibt es beim Speicher der Server-Instanz.
 */
export class FestspielenStore {
  /** danach gilt ein Stand als alt: wird noch gezeigt, aber im Hintergrund erneuert */
  static readonly FRESH_MS = 30 * 60_000
  private static readonly memory = new Map<string, FestspielenData>()

  constructor(private readonly db: SupabaseClient | null) {}

  static isStale(d: FestspielenData, now = Date.now()) {
    return now - Date.parse(d.updatedAt) > this.FRESH_MS
  }

  async get(key: string): Promise<FestspielenData | null> {
    const known = FestspielenStore.memory.get(key) ?? null
    // Alter Stand im Speicher: eine andere Instanz kann inzwischen einen neueren gespeichert haben
    if (known && !FestspielenStore.isStale(known)) return known
    if (!this.db) return known
    const { data } = await this.db.from('festspielen_cache').select('data').eq('key', key).maybeSingle()
    const stored = (data?.data as FestspielenData | undefined) ?? null
    if (!stored || (known && known.updatedAt >= stored.updatedAt)) return known
    FestspielenStore.memory.set(key, stored)
    return stored
  }

  async save(key: string, value: FestspielenData) {
    FestspielenStore.memory.set(key, value)
    if (!this.db) return
    const { error } = await this.db.from('festspielen_cache').upsert({ key, data: value, updated_at: value.updatedAt })
    if (error) console.warn(`Festspielen ${key} nicht gespeichert: ${error.message}`)
  }
}
