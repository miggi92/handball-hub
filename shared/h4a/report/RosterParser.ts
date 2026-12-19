import type { Official, RosterPlayer, TeamSheet } from '../types'

/**
 * Liest eine Mannschaftsliste aus dem Spielbericht.
 * Zeilen: "7 Anna Beispiel 4 3/2 12:30" = Nr, Name, Tore, 7m-Versuche/7m-Tore, Strafzeiten …
 * Danach die Offiziellen "A Paul Trainer" … "E".
 */
export class RosterParser {
  private static readonly PLAYER = /^(\d{1,3})\s+(.+)$/
  private static readonly OFFICIAL = /^([A-E])(?:\s+(.*))?$/

  static isPlaceholder(s: string) {
    return /^(N\.N\.?\s*)+$/.test(s.trim())
  }

  parse(name: string, lines: string[]): TeamSheet {
    const players: RosterPlayer[] = []
    const officials: Official[] = []
    let inOfficials = false
    for (const line of lines) {
      const off = RosterParser.OFFICIAL.exec(line)
      if (off) {
        inOfficials = true
        if (off[2] && !RosterParser.isPlaceholder(off[2])) officials.push({ role: off[1]!, name: off[2].trim() })
        continue
      }
      if (inOfficials) continue
      const player = this.parsePlayer(line)
      if (player) players.push(player)
    }
    return { name, players, officials }
  }

  private parsePlayer(line: string): RosterPlayer | null {
    const m = RosterParser.PLAYER.exec(line)
    if (!m) return null
    const words: string[] = []
    const stats: string[] = []
    for (const w of m[2]!.split(/\s+/)) {
      if (stats.length || /\d/.test(w)) stats.push(w)
      else words.push(w)
    }
    const name = words.join(' ').trim()
    if (!name || RosterParser.isPlaceholder(name)) return null
    let goals = 0
    let sevenMAttempts = 0
    let sevenMGoals = 0
    for (const tok of stats) {
      const seven = /^(\d+)\/(\d+)$/.exec(tok)
      if (seven) {
        sevenMAttempts = Number(seven[1])
        sevenMGoals = Number(seven[2])
      } else if (/^\d{1,2}$/.test(tok) && !goals) goals = Number(tok)
    }
    return { nr: m[1]!, name, goals, sevenMAttempts, sevenMGoals }
  }
}
