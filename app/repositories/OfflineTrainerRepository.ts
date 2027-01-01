// Offline-Schicht um das Supabase-Repository (Hallen haben oft schlechtes Netz):
// - Lesen: Ergebnis wird im Browser zwischengespeichert; ohne Netz (oder nach Zeitüberschreitung) kommt der letzte Stand.
// - Schreiben: Spielnotizen, Spielerinfos, Spielzüge und Wurfbilder ohne Foto landen ohne Netz in einer Warteschlange (Outbox)
//   und werden übertragen, sobald wieder Netz da ist. Ausstehende Änderungen werden über gelesene Daten gelegt.
// - Alles andere (Mannschaft anlegen, Teilen, Foto hochladen, Push) braucht Netz und meldet das verständlich.
import { Outbox, type AiSummary, type AiSummaryKind, type MemberRole, type OutboxEntry } from '#shared'
import type { TeamRecord, GameNoteRecord, NewShotChart, NewTeam, PlayRecord, PlayerRecord, PushSubscriptionRecord, ShotChartRecord, TrainerRepository } from './TrainerRepository'

export type KeyValueStorage = Pick<Storage, 'getItem' | 'setItem' | 'removeItem' | 'key' | 'length'>

export interface SyncStatus {
  /** wartende Änderungen */
  pending: number
  /** Änderungen, die der Server abgelehnt hat */
  failed: OutboxEntry[]
  syncing: boolean
  /** zuletzt aus dem Zwischenspeicher statt vom Server gelesen */
  stale: boolean
}

export class OfflineError extends Error {
  constructor(message = 'Keine Verbindung – das geht nur mit Netz.') {
    super(message)
    this.name = 'OfflineError'
  }
}

type PlayerEntry = PlayerRecord & { ownerId: string }
type ChartEntry = ShotChartRecord

export class OfflineTrainerRepository implements TrainerRepository {
  static readonly CACHE = 'trainerbank-cache-v1:'
  static readonly OUTBOX = 'trainerbank-outbox-v1:'
  /** danach gilt das Netz als zu schlecht: Lesen nimmt den Zwischenspeicher, Schreiben die Warteschlange */
  static readonly TIMEOUT = 8000

  private outboxes = new Map<string, Outbox>()
  private listeners = new Set<(s: SyncStatus) => void>()
  private syncing: Promise<void> | null = null
  private syncTimer: ReturnType<typeof setTimeout> | null = null
  private stale = false

  constructor(
    private readonly inner: TrainerRepository,
    private readonly storage: KeyValueStorage,
    private readonly online: () => boolean = () => true,
    private readonly timeout = OfflineTrainerRepository.TIMEOUT,
  ) {}

  get kind() {
    return this.inner.kind
  }

  /** Netzfehler (kein Netz, abgebrochen, Zeitüberschreitung) – im Gegensatz zu Fehlern des Servers (Rechte, Daten) */
  static isNetworkError(e: unknown) {
    if (e instanceof OfflineError) return true
    const err = e as { name?: string; message?: string } | null
    if (err?.name === 'TimeoutError' || err?.name === 'AbortError') return true
    return /failed to fetch|fetch failed|networkerror|network request failed|load failed|internet connection/i.test(String(err?.message ?? ''))
  }

  // ---------- Status

  onStatus(fn: (s: SyncStatus) => void) {
    this.listeners.add(fn)
    void this.emit()
    return () => this.listeners.delete(fn)
  }

  private async emit() {
    if (!this.listeners.size) return
    const box = await this.outbox()
    const s: SyncStatus = { pending: box.size, failed: box.entries.filter((e) => e.error), syncing: !!this.syncing, stale: this.stale }
    for (const fn of this.listeners) fn(s)
  }

  // ---------- Speicher (je Account getrennt)

  private async uid() {
    return (await this.inner.currentUserId()) ?? 'anon'
  }

  private async outbox() {
    const uid = await this.uid()
    let box = this.outboxes.get(uid)
    if (!box) {
      box = new Outbox(this.load<OutboxEntry[]>(OfflineTrainerRepository.OUTBOX + uid) ?? [])
      this.outboxes.set(uid, box)
    }
    return box
  }

  private async saveOutbox(box: Outbox) {
    this.store(OfflineTrainerRepository.OUTBOX + (await this.uid()), box.toJSON())
    void this.emit()
  }

  private load<T>(key: string): T | undefined {
    try {
      const raw = this.storage.getItem(key)
      return raw == null ? undefined : (JSON.parse(raw) as T)
    } catch {
      return undefined
    }
  }

  private store(key: string, value: unknown) {
    try {
      this.storage.setItem(key, JSON.stringify(value))
    } catch {
      // Speicher voll: Zwischenspeicher leeren und noch einmal versuchen (die Warteschlange ist wichtiger)
      this.clearCache()
      try {
        this.storage.setItem(key, JSON.stringify(value))
      } catch (e) {
        console.warn('Offline-Speicher voll', e)
      }
    }
  }

  private cachePrefix(uid: string) {
    return `${OfflineTrainerRepository.CACHE}${uid}:`
  }

  /** alle zwischengespeicherten Werte, deren Schlüssel so beginnt */
  private loadAll<T>(prefix: string): T[] {
    const out: T[] = []
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i)
      if (!k?.startsWith(prefix)) continue
      const v = this.load<T>(k)
      if (v != null) out.push(v)
    }
    return out
  }

  /** Zwischenspeicher aller Accounts leeren (beim Abmelden); wartende Änderungen bleiben */
  clearCache() {
    const keys: string[] = []
    for (let i = 0; i < this.storage.length; i++) {
      const k = this.storage.key(i)
      if (k?.startsWith(OfflineTrainerRepository.CACHE)) keys.push(k)
    }
    keys.forEach((k) => this.storage.removeItem(k))
  }

  /** fn erst aufrufen, wenn Netz da ist; nach TIMEOUT aufgeben (die Anfrage läuft im Hintergrund weiter) */
  private withTimeout<T>(fn: () => Promise<T>): Promise<T> {
    if (!this.online()) return Promise.reject(new OfflineError())
    const p = fn()
    return new Promise<T>((resolve, reject) => {
      const t = setTimeout(() => reject(Object.assign(new Error('Zeitüberschreitung'), { name: 'TimeoutError' })), this.timeout)
      p.then(
        (v) => (clearTimeout(t), resolve(v)),
        (e) => (clearTimeout(t), reject(e)),
      )
    })
  }

  /** Lesen mit Zwischenspeicher */
  private async read<T>(key: string, fn: () => Promise<T>, fallback?: () => T | undefined): Promise<T> {
    const cacheKey = `${this.cachePrefix(await this.uid())}${key}`
    try {
      const value = await this.withTimeout(fn)
      this.store(cacheKey, value)
      this.setStale(false)
      return value
    } catch (e) {
      if (!OfflineTrainerRepository.isNetworkError(e)) throw e
      const cached = this.load<T>(cacheKey) ?? fallback?.()
      if (cached === undefined) throw new OfflineError('Keine Verbindung – diese Daten wurden auf dem Gerät noch nie geladen.')
      this.setStale(true)
      return cached
    }
  }

  private setStale(v: boolean) {
    if (this.stale === v) return
    this.stale = v
    void this.emit()
  }

  /** Nur mit Netz; Netzfehler werden verständlich gemeldet */
  private async live<T>(fn: () => Promise<T>): Promise<T> {
    try {
      return await (this.online() ? fn() : Promise.reject(new OfflineError()))
    } catch (e) {
      throw OfflineTrainerRepository.isNetworkError(e) ? new OfflineError() : e
    }
  }

  /**
   * Schreiben: direkt, wenn möglich; ohne Netz (oder wenn für denselben Datensatz noch etwas wartet) in die Warteschlange.
   * Liefert true, wenn direkt geschrieben wurde.
   */
  private async write(kind: string, key: string, direct: () => Promise<unknown>, queue: (box: Outbox) => void): Promise<boolean> {
    const box = await this.outbox()
    if (!box.find(kind, key)) {
      try {
        await this.withTimeout(direct)
        return true
      } catch (e) {
        if (!OfflineTrainerRepository.isNetworkError(e)) throw e
      }
    }
    queue(box)
    await this.saveOutbox(box)
    this.scheduleSync()
    return false
  }

  // ---------- Übertragen

  private scheduleSync(delay = 3000) {
    if (this.syncTimer) clearTimeout(this.syncTimer)
    this.syncTimer = setTimeout(() => {
      this.syncTimer = null
      void this.sync()
    }, delay)
  }

  /** Wartende Änderungen übertragen (bei Netzfehler wird abgebrochen und später erneut versucht) */
  sync(): Promise<void> {
    if (this.syncing) return this.syncing
    this.syncing = this.runSync().finally(() => {
      this.syncing = null
      void this.emit()
    })
    void this.emit()
    return this.syncing
  }

  private async runSync() {
    const box = await this.outbox()
    for (const entry of box.entries.filter((e) => !e.error).map((e) => ({ ...e }))) {
      if (!this.online()) return
      try {
        await this.withTimeout(() => this.apply(entry))
        box.ack(entry)
        this.setStale(false) // Server erreichbar
      } catch (e) {
        if (OfflineTrainerRepository.isNetworkError(e)) {
          await this.saveOutbox(box)
          return
        }
        box.fail(entry, (e as Error).message || 'Unbekannter Fehler')
      }
      await this.saveOutbox(box)
    }
  }

  private async apply(e: OutboxEntry) {
    switch (e.kind) {
      case 'note':
        return this.inner.saveGameNote(e.data as GameNoteRecord)
      case 'player': {
        const { ownerId, ...p } = e.data as PlayerEntry
        return this.inner.savePlayer(p, ownerId)
      }
      case 'chart': {
        const c = e.data as ChartEntry
        if (e.op === 'delete') return this.inner.removeShotChart(c)
        if (!e.created) return this.inner.updateShotChart(c)
        try {
          return await this.inner.addShotChart(c, null)
        } catch (err) {
          // erster Versuch kam doch an (Antwort ging verloren) -> nur noch ändern
          if ((err as { code?: string }).code === '23505') return this.inner.updateShotChart(c)
          throw err
        }
      }
      case 'play': {
        const p = e.data as PlayRecord
        if (e.op === 'delete') return this.inner.removePlay(p)
        if (!e.created) return this.inner.updatePlay(p)
        try {
          return await this.inner.addPlay(p)
        } catch (err) {
          if ((err as { code?: string }).code === '23505') return this.inner.updatePlay(p)
          throw err
        }
      }
      default:
        throw new Error(`Unbekannte Änderung: ${e.kind}`)
    }
  }

  /** abgelehnte Änderung erneut versuchen bzw. verwerfen */
  async retry(entry: Pick<OutboxEntry, 'kind' | 'key'>) {
    const box = await this.outbox()
    box.reset(entry.kind, entry.key)
    await this.saveOutbox(box)
    return this.sync()
  }

  async discard(entry: Pick<OutboxEntry, 'kind' | 'key'>) {
    const box = await this.outbox()
    box.drop(entry.kind, entry.key)
    await this.saveOutbox(box)
  }

  // ---------- Mannschaften

  currentUserId() {
    return this.inner.currentUserId()
  }

  async listTeams() {
    const prefix = this.cachePrefix(await this.uid())
    return this.read(
      'teams',
      async () => {
        const teams = await this.inner.listTeams()
        teams.forEach((t) => this.store(`${prefix}team:${t.id}`, t))
        return teams
      },
      // noch nie die Übersicht geladen, aber einzelne Mannschaften
      () => {
        const teams = this.loadAll<TeamRecord>(`${prefix}team:`)
        return teams.length ? teams.sort((a, b) => a.createdAt.localeCompare(b.createdAt)) : undefined
      },
    )
  }

  getTeam(id: string) {
    return this.read(`team:${id}`, () => this.inner.getTeam(id))
  }

  addTeam(t: NewTeam) {
    return this.live(() => this.inner.addTeam(t))
  }

  removeTeam(id: string) {
    return this.live(() => this.inner.removeTeam(id))
  }

  // ---------- Spielerinfos

  private static playerKey(p: PlayerRecord, owner: string) {
    return `${owner}|${p.club}|${p.nameKey}`
  }

  async listPlayers(clubs: string[], owner?: string | null) {
    const ownerId = owner ?? (await this.inner.currentUserId())
    const list = await this.read(`players:${ownerId}:${[...clubs].sort().join('|')}`, () => this.inner.listPlayers(clubs, owner))
    const box = await this.outbox()
    return box
      .overlay<PlayerRecord>(list, 'player', (p) => OfflineTrainerRepository.playerKey(p, ownerId ?? ''), (p) => clubs.includes(p.club) && (p as PlayerEntry).ownerId === ownerId)
      .map((p) => {
        const { ownerId: _o, ...rest } = p as PlayerEntry
        return rest
      })
  }

  async savePlayer(p: PlayerRecord, owner?: string | null) {
    const ownerId = owner ?? (await this.inner.currentUserId()) ?? ''
    let saved = p
    await this.write(
      'player',
      OfflineTrainerRepository.playerKey(p, ownerId),
      async () => (saved = await this.inner.savePlayer(p, owner)),
      (box) => box.put('player', OfflineTrainerRepository.playerKey(p, ownerId), { ...p, ownerId }),
    )
    return saved
  }

  // ---------- Spielnotizen

  async getGameNote(teamId: string, gameId: string) {
    const key = `${teamId}|${gameId}`
    const pending = (await this.outbox()).find('note', key)
    if (pending?.op === 'put') return pending.data as GameNoteRecord
    return this.read(`note:${key}`, () => this.inner.getGameNote(teamId, gameId))
  }

  async saveGameNote(n: GameNoteRecord) {
    const key = `${n.teamId}|${n.gameId}`
    await this.write('note', key, () => this.inner.saveGameNote(n), (box) => box.put('note', key, n))
  }

  // ---------- KI-Zusammenfassungen (lesen auch offline aus dem Zwischenspeicher; erstellen braucht ohnehin Netz)

  async getAiSummary(teamId: string, kind: AiSummaryKind, subject: string) {
    return this.read(`ai:${teamId}:${kind}:${subject}`, () => this.inner.getAiSummary(teamId, kind, subject), () => null)
  }

  async saveAiSummary(teamId: string, subject: string, summary: AiSummary) {
    await this.live(() => this.inner.saveAiSummary(teamId, subject, summary))
    this.store(`${this.cachePrefix(await this.uid())}ai:${teamId}:${summary.kind}:${subject}`, summary)
  }

  // ---------- Spielzüge

  async listPlays(teamId: string) {
    const list = await this.read(`plays:${teamId}`, () => this.inner.listPlays(teamId))
    return (await this.outbox()).overlay(list, 'play', (p) => p.id, (p) => p.teamId === teamId)
  }

  async addPlay(p: PlayRecord) {
    await this.write('play', p.id, () => this.inner.addPlay(p), (box) => box.put('play', p.id, p, { created: true }))
  }

  async updatePlay(p: PlayRecord) {
    await this.write('play', p.id, () => this.inner.updatePlay(p), (box) => box.put('play', p.id, p))
  }

  async removePlay(p: PlayRecord) {
    await this.write('play', p.id, () => this.inner.removePlay(p), (box) => box.delete('play', p.id, p))
  }

  // ---------- Wurfbilder

  async listShotCharts(teamId: string, opponent: string) {
    const list = await this.read(`charts:${teamId}:${opponent}`, () => this.inner.listShotCharts(teamId, opponent))
    return (await this.outbox()).overlay(list, 'chart', (c) => c.id, (c) => c.teamId === teamId && c.opponent === opponent)
  }

  async addShotChart(c: NewShotChart, image: Blob | null) {
    // Fotos brauchen Netz (zu groß für die Warteschlange)
    if (image) return this.live(() => this.inner.addShotChart(c, image))
    const id = c.id ?? crypto.randomUUID()
    let saved: ShotChartRecord = { ...c, id, path: null, createdAt: new Date().toISOString(), ownerId: await this.inner.currentUserId() }
    await this.write(
      'chart',
      id,
      async () => (saved = await this.inner.addShotChart({ ...c, id }, null)),
      (box) => box.put('chart', id, saved, { created: true }),
    )
    return saved
  }

  async updateShotChart(c: ShotChartRecord) {
    let saved = c
    await this.write(
      'chart',
      c.id,
      async () => (saved = await this.inner.updateShotChart(c)),
      (box) => box.put('chart', c.id, c),
    )
    return saved
  }

  async removeShotChart(c: ShotChartRecord) {
    await this.write('chart', c.id, () => this.inner.removeShotChart(c), (box) => box.delete('chart', c.id, c))
  }

  async shotChartUrls(charts: ShotChartRecord[]) {
    try {
      return await this.withTimeout(() => this.inner.shotChartUrls(charts))
    } catch (e) {
      if (OfflineTrainerRepository.isNetworkError(e)) return new Map<string, string>()
      throw e
    }
  }

  // ---------- Teilen, Push: nur mit Netz

  listMembers(teamId: string) {
    return this.live(() => this.inner.listMembers(teamId))
  }
  updateMemberRole(teamId: string, userId: string, role: MemberRole) {
    return this.live(() => this.inner.updateMemberRole(teamId, userId, role))
  }
  removeMember(teamId: string, userId: string) {
    return this.live(() => this.inner.removeMember(teamId, userId))
  }
  listInvites(teamId: string) {
    return this.live(() => this.inner.listInvites(teamId))
  }
  createInvite(teamId: string, role: MemberRole) {
    return this.live(() => this.inner.createInvite(teamId, role))
  }
  removeInvite(id: string) {
    return this.live(() => this.inner.removeInvite(id))
  }
  inviteInfo(token: string) {
    return this.live(() => this.inner.inviteInfo(token))
  }
  acceptInvite(token: string, name: string) {
    return this.live(() => this.inner.acceptInvite(token, name))
  }
  getPushSubscription(endpoint: string) {
    return this.live(() => this.inner.getPushSubscription(endpoint))
  }
  savePushSubscription(s: PushSubscriptionRecord) {
    return this.live(() => this.inner.savePushSubscription(s))
  }
  removePushSubscription(endpoint: string) {
    return this.live(() => this.inner.removePushSubscription(endpoint))
  }
}
