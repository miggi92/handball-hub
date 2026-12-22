import { computeClub, parseTeam, relatedTeam, type FestspielenResult } from '../festspielen.js'
import type { FestspielenCategory, Gender } from './LeagueClass'

export interface FestspielenGame {
  gID: string
  sGID: string | null
  lId: number
  cat: FestspielenCategory
  date: string
  time: string
  home: string
  guest: string
  homeGoals: string | null
  guestGoals: string | null
  roster: { home: { nr: string; name: string }[]; guest: { nr: string; name: string }[] } | null
}

const CATEGORIES: Record<Gender, FestspielenCategory[]> = { m: ['M', 'mA', 'mB'], w: ['F', 'wA', 'wB'] }
// Die Regeldatei kennt nur die weiblichen Klassen; für Männer gelten dieselben Regeln
const TO_RULES: Record<FestspielenCategory, 'F' | 'wA' | 'wB'> = { M: 'F', mA: 'wA', mB: 'wB', F: 'F', wA: 'wA', wB: 'wB' }

/** Festspiel-Status eines Vereins – immer nur für Männer ODER Frauen (TV Flein gibt es in beiden). */
export class ClubFestspielen {
  /** Spiele der passenden Klassen, die für den Verein zählen (Aktive des Vereins + zugehörige Jugend) */
  static relevant<G extends Pick<FestspielenGame, 'cat' | 'home' | 'guest'>>(games: G[], club: string, gender: Gender): G[] {
    const [senior] = CATEGORIES[gender]
    return games.filter(
      (g) =>
        CATEGORIES[gender].includes(g.cat) &&
        [g.home, g.guest].some((t) => (g.cat === senior ? parseTeam(t).club === club : relatedTeam(club, t))),
    )
  }

  static compute(games: FestspielenGame[], club: string, gender: Gender, now?: string): FestspielenResult {
    const input = this.relevant(games, club, gender).map((g) => ({ ...g, cat: TO_RULES[g.cat] }))
    const result = computeClub(input, club, now)
    return gender === 'm' ? this.male(result) : result
  }

  /** Texte und Klassen der Regeldatei auf Männer umschreiben */
  private static male(r: FestspielenResult): FestspielenResult {
    const text = (s: string) =>
      s
        .replace(/^Jugendspielerin,/, 'Jugendspieler,')
        .replace(/\(w([AB])\)/g, '(m$1)')
        .replace(/^schon in ((?:Frauen|[AB]-Jugend) und (?:Frauen|[AB]-Jugend)) eingesetzt/, (_, c: string) => `schon in ${c.replace('Frauen', 'Männer')} eingesetzt`)
    return {
      ...r,
      players: r.players.map((p) => ({
        ...p,
        youthTeams: p.youthTeams.map((y) => ({ ...y, team: text(y.team), cat: y.cat.replace(/^w/, 'm') })),
      })),
      violations: r.violations.map((v) => ({ ...v, reasons: v.reasons.map((x) => ({ ...x, text: text(x.text) })) })),
    }
  }
}
