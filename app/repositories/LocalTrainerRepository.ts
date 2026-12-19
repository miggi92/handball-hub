import type { GameNoteRecord, NewShotChart, NewTeam, PlayerRecord, ShotChartRecord, TeamRecord, TrainerRepository } from './TrainerRepository'

interface Store {
  teams: TeamRecord[]
  players: PlayerRecord[]
  notes: GameNoteRecord[]
  shotCharts: ShotChartRecord[]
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

  async listTeams() {
    return this.read().teams
  }

  async getTeam(id: string) {
    return this.read().teams.find((t) => t.id === id) ?? null
  }

  async addTeam(t: NewTeam) {
    const s = this.read()
    const team: TeamRecord = { ...t, id: crypto.randomUUID(), createdAt: new Date().toISOString() }
    s.teams.push(team)
    this.write(s)
    return team
  }

  async removeTeam(id: string) {
    const s = this.read()
    s.teams = s.teams.filter((t) => t.id !== id)
    s.notes = s.notes.filter((n) => n.teamId !== id)
    s.shotCharts = s.shotCharts.filter((c) => c.teamId !== id)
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

  async listShotCharts(teamId: string, opponent: string) {
    // ältere Demo-Daten ohne shots-Feld
    return this.read()
      .shotCharts.filter((c) => c.teamId === teamId && c.opponent === opponent)
      .map((c) => ({ ...c, shots: c.shots ?? [] }))
  }

  async addShotChart(c: NewShotChart, image: Blob | null) {
    const s = this.read()
    const path = image ? await LocalTrainerRepository.dataUrl(image) : null
    const chart: ShotChartRecord = { ...c, id: crypto.randomUUID(), path, createdAt: new Date().toISOString() }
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

  // Demo-Modus: ohne Server-Konto keine Push-Benachrichtigungen
  async getPushSubscription() {
    return null
  }

  async savePushSubscription(): Promise<void> {
    throw new Error('Benachrichtigungen gibt es nur mit Account')
  }

  async removePushSubscription() {}
}
