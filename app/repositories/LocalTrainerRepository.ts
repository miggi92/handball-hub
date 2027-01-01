import type { AiSummary, AiSummaryKind } from '#shared'
import type { GameNoteRecord, InviteRecord, MemberRecord, NewShotChart, NewTeam, PlayRecord, PlayerRecord, ShotChartRecord, TeamRecord, TrainerRepository } from './TrainerRepository'

interface Store {
  teams: TeamRecord[]
  players: PlayerRecord[]
  notes: GameNoteRecord[]
  shotCharts: ShotChartRecord[]
  plays?: PlayRecord[]
  aiSummaries?: { teamId: string; subject: string; summary: AiSummary }[]
}

/** Demo-Modus: alles im localStorage des Browsers, ohne Account. */
export class LocalTrainerRepository implements TrainerRepository {
  readonly kind = 'local' as const
  private static readonly KEY = 'trainerbank-demo-v1'

  private read(): Store {
    try {
      return { teams: [], players: [], notes: [], shotCharts: [], ...JSON.parse(localStorage.getItem(LocalTrainerRepository.KEY) || '{}') }
    } catch {
      return { teams: [], players: [], notes: [], shotCharts: [] }
    }
  }

  private write(s: Store) {
    try {
      localStorage.setItem(LocalTrainerRepository.KEY, JSON.stringify(s))
    } catch (e) {
      if (e instanceof DOMException && e.name === 'QuotaExceededError') {
        throw new Error('Speicher im Browser ist voll – im Demo-Modus passen nur wenige Bilder. Mit Account gibt es das Limit nicht.')
      }
      throw e
    }
  }

  private static readonly USER = 'local'

  async currentUserId() {
    return LocalTrainerRepository.USER
  }

  // Demo-Daten ohne Rolle: immer Trainer:in
  private static team(t: TeamRecord): TeamRecord {
    return { ...t, role: 'owner', ownerId: LocalTrainerRepository.USER }
  }

  async listTeams() {
    return this.read().teams.map(LocalTrainerRepository.team)
  }

  async getTeam(id: string) {
    const t = this.read().teams.find((t) => t.id === id)
    return t ? LocalTrainerRepository.team(t) : null
  }

  async addTeam(t: NewTeam) {
    const s = this.read()
    const team: TeamRecord = { ...t, id: crypto.randomUUID(), createdAt: new Date().toISOString(), role: 'owner', ownerId: LocalTrainerRepository.USER }
    s.teams.push(team)
    this.write(s)
    return team
  }

  async removeTeam(id: string) {
    const s = this.read()
    s.teams = s.teams.filter((t) => t.id !== id)
    s.notes = s.notes.filter((n) => n.teamId !== id)
    s.shotCharts = s.shotCharts.filter((c) => c.teamId !== id)
    s.plays = s.plays?.filter((p) => p.teamId !== id)
    this.write(s)
  }

  async listPlayers(clubs: string[]) {
    return this.read().players.filter((p) => clubs.includes(p.club))
  }

  async savePlayer(p: PlayerRecord) {
    const s = this.read()
    const saved = { ...p, id: p.id ?? crypto.randomUUID() }
    s.players = [...s.players.filter((x) => !(x.club === p.club && x.nameKey === p.nameKey)), saved]
    this.write(s)
    return saved
  }

  async getGameNote(teamId: string, gameId: string) {
    return this.read().notes.find((n) => n.teamId === teamId && n.gameId === gameId) ?? null
  }

  async saveGameNote(n: GameNoteRecord) {
    const s = this.read()
    s.notes = [...s.notes.filter((x) => !(x.teamId === n.teamId && x.gameId === n.gameId)), n]
    this.write(s)
  }

  async getAiSummary(teamId: string, kind: AiSummaryKind, subject: string) {
    return this.read().aiSummaries?.find((x) => x.teamId === teamId && x.subject === subject && x.summary.kind === kind)?.summary ?? null
  }

  async saveAiSummary(teamId: string, subject: string, summary: AiSummary) {
    const s = this.read()
    const keep = (s.aiSummaries ?? []).filter((x) => !(x.teamId === teamId && x.subject === subject && x.summary.kind === summary.kind))
    s.aiSummaries = [...keep, { teamId, subject, summary }]
    this.write(s)
  }

  async listPlays(teamId: string) {
    return (this.read().plays ?? []).filter((p) => p.teamId === teamId)
  }

  async addPlay(p: PlayRecord) {
    const s = this.read()
    s.plays = [...(s.plays ?? []), p]
    this.write(s)
  }

  async updatePlay(p: PlayRecord) {
    const s = this.read()
    s.plays = (s.plays ?? []).map((x) => (x.id === p.id ? p : x))
    this.write(s)
  }

  async removePlay(p: PlayRecord) {
    const s = this.read()
    s.plays = (s.plays ?? []).filter((x) => x.id !== p.id)
    this.write(s)
  }

  async listShotCharts(teamId: string, opponent: string) {
    // ältere Demo-Daten ohne shots-Feld
    return this.read()
      .shotCharts.filter((c) => c.teamId === teamId && c.opponent === opponent)
      .map((c) => ({ ...c, shots: c.shots ?? [], ownerId: LocalTrainerRepository.USER }))
  }

  async addShotChart(c: NewShotChart, image: Blob | null) {
    const s = this.read()
    const path = image ? await LocalTrainerRepository.dataUrl(image) : null
    const chart: ShotChartRecord = { ...c, id: c.id ?? crypto.randomUUID(), path, createdAt: new Date().toISOString(), ownerId: LocalTrainerRepository.USER }
    s.shotCharts.push(chart)
    this.write(s)
    return chart
  }

  async updateShotChart(c: ShotChartRecord) {
    const s = this.read()
    const old = s.shotCharts.find((x) => x.id === c.id)
    if (!old) throw new Error('Wurfbild nicht gefunden')
    const saved = { ...old, gameId: c.gameId, takenOn: c.takenOn, notes: c.notes, shots: c.shots }
    s.shotCharts = s.shotCharts.map((x) => (x.id === c.id ? saved : x))
    this.write(s)
    return saved
  }

  async removeShotChart(c: ShotChartRecord) {
    const s = this.read()
    s.shotCharts = s.shotCharts.filter((x) => x.id !== c.id)
    this.write(s)
  }

  async shotChartUrls(charts: ShotChartRecord[]) {
    return new Map(charts.flatMap((c) => (c.path ? [[c.id, c.path] as const] : [])))
  }

  private static dataUrl(blob: Blob) {
    return new Promise<string>((resolve, reject) => {
      const r = new FileReader()
      r.onload = () => resolve(String(r.result))
      r.onerror = () => reject(r.error)
      r.readAsDataURL(blob)
    })
  }

  // Demo-Modus: Teilen braucht Accounts
  async listMembers(): Promise<MemberRecord[]> {
    return []
  }
  async listInvites(): Promise<InviteRecord[]> {
    return []
  }
  async inviteInfo() {
    return null
  }
  async updateMemberRole(): Promise<void> {
    throw LocalTrainerRepository.noSharing()
  }
  async removeMember(): Promise<void> {
    throw LocalTrainerRepository.noSharing()
  }
  async createInvite(): Promise<InviteRecord> {
    throw LocalTrainerRepository.noSharing()
  }
  async removeInvite(): Promise<void> {
    throw LocalTrainerRepository.noSharing()
  }
  async acceptInvite(): Promise<string> {
    throw LocalTrainerRepository.noSharing()
  }
  private static noSharing() {
    return new Error('Teilen gibt es nur mit Account')
  }

  // Demo-Modus: ohne Server-Konto keine Push-Benachrichtigungen
  async getPushSubscription() {
    return null
  }

  async savePushSubscription(): Promise<void> {
    throw new Error('Benachrichtigungen gibt es nur mit Account')
  }

  async removePushSubscription() {}
}
