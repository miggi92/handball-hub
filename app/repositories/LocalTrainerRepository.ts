import type { GameNoteRecord, NewTeam, PlayerRecord, TeamRecord, TrainerRepository } from './TrainerRepository'

interface Store {
  teams: TeamRecord[]
  players: PlayerRecord[]
  notes: GameNoteRecord[]
}

/** Demo-Modus: alles im localStorage des Browsers, ohne Account. */
export class LocalTrainerRepository implements TrainerRepository {
  readonly kind = 'local' as const
  private static readonly KEY = 'trainerbank-demo-v1'

  private read(): Store {
    try {
      return { teams: [], players: [], notes: [], ...JSON.parse(localStorage.getItem(LocalTrainerRepository.KEY) || '{}') }
    } catch {
      return { teams: [], players: [], notes: [] }
    }
  }

  private write(s: Store) {
    localStorage.setItem(LocalTrainerRepository.KEY, JSON.stringify(s))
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

  // Demo-Modus: ohne Server-Konto keine Push-Benachrichtigungen
  async getPushSubscription() {
    return null
  }

  async savePushSubscription(): Promise<void> {
    throw new Error('Benachrichtigungen gibt es nur mit Account')
  }

  async removePushSubscription() {}
}
