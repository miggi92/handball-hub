/**
 * Ordnet Kurznamen aus dem Spielplan ("SU Neckarsulm 3", "TSV Hardth.") den langen Namen
 * aus der Tabelle ("Sport-Union Neckarsulm 3", "TSV Hardthausen") zu.
 */
export class TeamNameMatcher {
  private static tokens(s: string) {
    return s
      .toLocaleLowerCase('de')
      .split(/\s+/)
      .map((t) => t.replace(/\.$/, ''))
      .filter(Boolean)
  }

  /** Ähnlichkeit (0 = passt nicht). Mannschaftsnummern müssen exakt übereinstimmen. */
  static score(short: string, long: string) {
    const a = this.tokens(short)
    const b = this.tokens(long)
    // Mannschaftsnummer (1–2 Ziffern) muss passen, Jahreszahlen ("TV 1895 Flein") werden ignoriert
    const isNum = (t: string) => /^\d{1,2}$/.test(t)
    const isYear = (t: string) => /^\d{3,4}$/.test(t)
    if (a.filter(isNum).join() !== b.filter(isNum).join()) return 0
    let score = 0
    for (const t of a.filter((t) => !isNum(t) && !isYear(t))) {
      const hit = b.some((w) => {
        if (w.startsWith(t)) return true
        const initials = w.split(/[-/]/).map((p) => p[0]).join('') // "su" ↔ "sport-union"
        return initials.length > 1 && initials === t
      })
      if (!hit) return 0
      score++
    }
    return score
  }

  /** Langname -> Kurzname (oder null) */
  static match(longNames: string[], shortNames: string[]) {
    const pairs: [number, string, string][] = []
    for (const l of longNames)
      for (const s of shortNames) {
        const sc = this.score(s, l)
        if (sc) pairs.push([sc + (s === l ? 100 : 0), l, s])
      }
    pairs.sort((x, y) => y[0] - x[0])
    const result = new Map<string, string | null>()
    const used = new Set<string>()
    for (const [, l, s] of pairs) {
      if (result.has(l) || used.has(s)) continue
      result.set(l, s)
      used.add(s)
    }
    // Genau ein Name auf jeder Seite übrig: zusammengehörig
    const restLong = longNames.filter((l) => !result.has(l))
    const restShort = shortNames.filter((s) => !used.has(s))
    if (restLong.length === 1 && restShort.length === 1) result.set(restLong[0]!, restShort[0]!)
    for (const l of longNames) if (!result.has(l)) result.set(l, null)
    return result
  }
}
