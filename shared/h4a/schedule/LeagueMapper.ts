import type { Game, League, LeagueInfo, Org, TableRow } from '../types'
import { isoDate } from '../util'
import { TeamNameMatcher } from './TeamNameMatcher'

/** Wandelt Rohdaten der h4a-Schnittstelle (if_g_json.php) in unsere Typen um. */
export class LeagueMapper {
  private static num(v: unknown) {
    const s = String(v ?? '').trim()
    return s === '' ? null : Number(s)
  }

  static game(g: any): Game {
    const sGID = g.sGID && String(g.sGID) !== '0' ? String(g.sGID) : null
    return {
      id: String(g.gID),
      reportId: sGID,
      nr: String(g.gNo ?? ''),
      date: isoDate(g.gDate),
      time: String(g.gTime ?? '').trim(),
      weekday: String(g.gWDay ?? '').trim(),
      home: String(g.gHomeTeam).trim(),
      guest: String(g.gGuestTeam).trim(),
      homeGoals: this.num(g.gHomeGoals),
      guestGoals: this.num(g.gGuestGoals),
      homeHalftime: this.num(g.gHomeGoals_1),
      guestHalftime: this.num(g.gGuestGoals_1),
      venue: {
        id: g.gGymnasiumID ? String(g.gGymnasiumID) : null,
        name: String(g.gGymnasiumName ?? '').trim(),
        street: String(g.gGymnasiumStreet ?? '').trim(),
        postal: String(g.gGymnasiumPostal ?? '').trim(),
        town: String(g.gGymnasiumTown ?? '').trim(),
      },
      comment: String(g.gComment ?? '').trim() || null,
      ticker: g.live === true && String(g.gToken ?? '').trim() ? String(g.gToken).trim() : null,
    }
  }

  /** Antwort von cmd=ps (Spielplan + Tabelle) */
  static league(raw: any, og: number, id: number): League {
    const { head, content } = raw
    const seen = new Set<string>()
    const games = [...(content?.actualGames?.games ?? []), ...(content?.futureGames?.games ?? [])]
      .map((g) => this.game(g))
      .filter((g) => (seen.has(g.id) ? false : (seen.add(g.id), true)))
      .sort((a, b) => `${a.date} ${a.time}`.localeCompare(`${b.date} ${b.time}`))
    const teams = [...new Set(games.flatMap((g) => [g.home, g.guest]))].sort((a, b) => a.localeCompare(b, 'de'))
    const score: any[] = content?.score ?? []
    const shortOf = TeamNameMatcher.match(score.map((r) => String(r.tabTeamname)), teams)
    const table: TableRow[] = score.map((r) => ({
      rank: Number(r.tabScore),
      teamId: String(r.tabTeamID),
      team: String(r.tabTeamname),
      short: shortOf.get(String(r.tabTeamname)) ?? null,
      played: Number(r.numPlayedGames) || 0,
      won: Number(r.numWonGames) || 0,
      draw: Number(r.numEqualGames) || 0,
      lost: Number(r.numLostGames) || 0,
      goalsFor: Number(r.numGoalsShot) || 0,
      goalsAgainst: Number(r.numGoalsGot) || 0,
      pointsPlus: Number(r.pointsPlus) || 0,
      pointsMinus: Number(r.pointsMinus) || 0,
    }))
    return {
      id,
      og,
      short: head?.sname ?? '',
      name: head?.name ?? '',
      headline: [head?.headline1, head?.headline2].filter(Boolean).join(' · '),
      updated: /(\d{2}\.\d{2}\.\d{4}, \d{2}:\d{2})/.exec(head?.actualized ?? '')?.[1] ?? null,
      teams,
      table,
      games,
    }
  }

  /** Antwort von cmd=po: Ligen */
  static leagues(raw: any): LeagueInfo[] {
    return (raw?.content?.classes ?? []).map((c: any) => ({
      id: Number(c.gClassID),
      short: String(c.gClassSname),
      name: String(c.gClassLname),
      gender: c.gClassGender ?? null,
      ageGroup: c.gClassAGsDesc ?? null,
    }))
  }

  /** Antwort von cmd=po: Bezirke aus dem Menü */
  static orgs(raw: any): Org[] {
    const list: Record<string, string> = raw?.menu?.org?.list ?? {}
    return Object.entries(list)
      .filter(([id]) => Number(id) > 0)
      .map(([id, name]) => ({ id: Number(id), name }))
  }
}

export const isPlayed = (g: Game) => g.homeGoals != null && g.guestGoals != null
