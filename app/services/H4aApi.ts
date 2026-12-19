// Typisierter Client für die eigenen Server-Routen unter /api/h4a
import type { League, LeagueInfo, Org, ParsedReport, TeamSeason } from '#shared'

export interface LeagueStats {
  leagueId: number
  games: number
  reports: number
  teams: Record<string, TeamSeason>
}

export class H4aApi {
  constructor(private readonly og: number) {}

  orgs() {
    return $fetch<Org[]>('/api/h4a/orgs', { query: { og: this.og } })
  }

  leagues(district?: number) {
    return $fetch<LeagueInfo[]>('/api/h4a/leagues', { query: { og: this.og, o: district } })
  }

  league(id: number) {
    return $fetch<League>(`/api/h4a/league/${id}`, { query: { og: this.og } })
  }

  stats(id: number) {
    return $fetch<LeagueStats>(`/api/h4a/league/${id}/stats`, { query: { og: this.og } })
  }

  report(sGID: string, home?: string, guest?: string) {
    return $fetch<ParsedReport>(`/api/h4a/report/${sGID}`, { query: { home, guest } })
  }
}
