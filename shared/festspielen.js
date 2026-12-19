// Festspiel-Regeln – übernommen aus dem Repo miggi92/Festspielen (shared/festspielen.js).
// Bei Regeländerungen dort ändern und hierher kopieren (siehe .agents/festspielen.md).
// @ts-nocheck
// Festspiel-Regeln (gemeinsam genutzt von App und Tests)
//
// - Man spielt sich immer nur in einer HÖHEREN Mannschaft des Vereins fest.
//   Rangfolge über den Namen: "TV Flein" (1.) > "TV Flein 2" > "TV Flein 3" …
// - In einer Mannschaft gilt:
//     2× hintereinander gespielt   -> festgespielt
//     2× hintereinander ausgesetzt -> wieder frei
//     abwechselnd                  -> Status bleibt unverändert
// - Wer in Mannschaft X festgespielt ist, darf in keiner Mannschaft unterhalb
//   von X mehr spielen.
// - Eine Spielerin darf in höchstens 2 Mannschaften des Vereins spielen.
// - Jugendspielerinnen (in der Saison in einer wA-/wB-Jugendmannschaft eingesetzt) spielen sich
//   bei den Aktiven nicht fest, dürfen aber in höchstens 3 Mannschaften spielen (inkl. Jugend).
// - Höchstens 2 Altersklassen pro Saison (z. B. wB + Frauen oder wB + wA, aber nicht wB + wA + Frauen).
//
// "Gespielt" = im Spielbericht mit Rückennummer eingetragen (Offizielle A–E zählen nicht).
// Gezählt werden nur Spiele, für die ein Spielbericht vorliegt.

export const STATUS = { FREE: 'frei', LOCKED: 'fest' }
export const MAX_TEAMS = 2
export const MAX_TEAMS_YOUTH = 3
export const YOUTH_CATS = ['wA', 'wB']
export const MAX_AGE_CLASSES = 2
export const CAT_LABEL = { F: 'Frauen', wA: 'A-Jugend', wB: 'B-Jugend' }

/** Wendet die Regel auf eine Folge von true/false (gespielt) an. */
export function evaluate(sequence) {
  let status = STATUS.FREE
  let lockedAt = null // die zwei Spiele, durch die sie (zuletzt) festgespielt wurde
  for (let i = 1; i < sequence.length; i++) {
    if (sequence[i] && sequence[i - 1]) {
      if (status !== STATUS.LOCKED) lockedAt = [i - 1, i]
      status = STATUS.LOCKED
    } else if (!sequence[i] && !sequence[i - 1]) status = STATUS.FREE
  }
  if (status !== STATUS.LOCKED) lockedAt = null
  const last = sequence.length ? sequence[sequence.length - 1] : false
  let hint = null
  if (status === STATUS.LOCKED && sequence.length && !last) hint = 'bald-frei'
  if (status === STATUS.FREE && last) hint = 'gefaehrdet'
  return { status, hint, lockedAt }
}

/** "TV Flein 2" -> { club: "TV Flein", rank: 2 }, "TV Flein" -> { club: "TV Flein", rank: 1 } */
export function parseTeam(team) {
  const name = team.trim()
  const m = /^(.*\S)\s+([2-9])$/.exec(name)
  return m ? { club: m[1], rank: Number(m[2]) } : { club: name, rank: 1 }
}

export function nameKey(name) {
  return name.toLocaleLowerCase('de').replace(/\s+/g, ' ').trim()
}

const isWomen = (g) => !g.cat || g.cat === 'F'

/** nameKey -> Liste aller Jugend-Einsätze { game, team, cat } */
export function youthIndex(games) {
  const idx = new Map()
  for (const g of games) {
    if (!YOUTH_CATS.includes(g.cat) || !g.roster) continue
    for (const side of ['home', 'guest'])
      for (const p of g.roster[side] || []) {
        const key = nameKey(p.name)
        if (!idx.has(key)) idx.set(key, [])
        idx.get(key).push({ game: g, team: g[side], cat: g.cat, nr: p.nr })
      }
  }
  return idx
}

// Allgemeine Namensbestandteile, die nichts über den Ort aussagen
const STOP = new Set(['hsg', 'tsv', 'jsg', 'jh', 'sg', 'tv', 'sv', 'tb', 'hc', 'hb', 'ha', 'ek', 'su', 'tg', 'tsg', 'tus', 'vfl',
  'vfb', 'mtv', 'sf', 'sc', 'fc', 'spvgg', 'team', 'handball', 'jugend', 'jugendhandball', 'union', 'sport'])
const tokens = (name) =>
  name.toLocaleLowerCase('de').split(/[^\p{L}]+/u).filter((w) => w.length >= 3 && !STOP.has(w))

/** Gehört ein (Jugend-)Team zum Verein? Gleicher Verein oder gemeinsamer Ortsname (auch abgekürzt). */
export function relatedTeam(club, team) {
  if (parseTeam(team).club === club) return true
  const a = tokens(club)
  const b = tokens(parseTeam(team).club)
  return a.some((x) => b.some((y) => x.startsWith(y) || y.startsWith(x)))
}

const when = (g) => `${g.date} ${g.time || '00:00'}`

/** Alle Vereine, die in den Spielen vorkommen. */
export function clubsOf(games) {
  return [...new Set(games.filter(isWomen).flatMap((g) => [parseTeam(g.home).club, parseTeam(g.guest).club]))]
}

/**
 * Berechnet für einen Verein: Mannschaften, Spielerinnen-Status und Verstöße.
 */
export function computeClub(games, club, now = new Date().toISOString().slice(0, 10), youth = youthIndex(games)) {
  // Einsätze = (Spiel, Mannschaft des Vereins) – ein Spiel kann zwei eigene Mannschaften enthalten
  const entries = []
  const teamMap = new Map()
  for (const g of games.filter(isWomen).sort((a, b) => when(a).localeCompare(when(b)))) {
    for (const side of ['home', 'guest']) {
      const t = parseTeam(g[side])
      if (t.club !== club) continue
      const team = g[side]
      if (!teamMap.has(team)) teamMap.set(team, { name: team, rank: t.rank, lId: g.lId, games: [] })
      teamMap.get(team).games.push(g)
      if (g.roster) entries.push({ game: g, team, rank: t.rank, side, roster: g.roster[side] || [] })
    }
  }
  const teams = [...teamMap.values()].sort((a, b) => a.rank - b.rank)
  const lowestRank = teams.length ? teams[teams.length - 1].rank : 1
  teams.forEach((t) => {
    t.next = t.games.find((g) => !g.homeGoals && g.date >= now) || null
    t.missing = t.games.filter((g) => !g.roster && g.date < now).length
  })

  const inRosterKey = (entry, key) => entry.roster.some((p) => nameKey(p.name) === key)
  const inRoster = (entry, key) => entry.roster.some((p) => nameKey(p.name) === key)
  const teamEntries = (team, before) =>
    entries.filter((e) => e.team === team && (!before || when(e.game) < when(before)))

  // Spielerinnen sammeln
  const players = new Map()
  for (const e of entries) {
    for (const p of e.roster) {
      const key = nameKey(p.name)
      if (!players.has(key)) {
        const yt = (youth.get(key) || []).filter((a) => relatedTeam(club, a.team))
        players.set(key, {
          key,
          name: p.name,
          nr: p.nr,
          teamOrder: [],
          youth: yt.length > 0,
          youthApps: yt,
          youthTeams: [...new Set(yt.map((a) => `${a.team}|${a.cat}`))].map((id) => {
            const [team, cat] = id.split('|')
            return { team: `${team} (${cat})`, cat, played: yt.filter((a) => a.team === team && a.cat === cat).length }
          }),
        })
      }
      const pl = players.get(key)
      pl.nr = p.nr
      if (!pl.teamOrder.includes(e.team)) pl.teamOrder.push(e.team)
    }
  }

  // Altersklassen: in welcher Reihenfolge kamen Frauen / wA / wB dazu? Ab der 3. ist es ein Verstoß.
  for (const pl of players.values()) {
    const first = new Map()
    const firstF = entries.find((e) => inRosterKey(e, pl.key))
    if (firstF) first.set('F', when(firstF.game))
    for (const a of pl.youthApps) if (!first.has(a.cat) || when(a.game) < first.get(a.cat)) first.set(a.cat, when(a.game))
    const order = [...first].sort((a, b) => a[1].localeCompare(b[1])).map(([cat]) => cat)
    pl.ageClasses = order
    pl.forbiddenCats = order.slice(MAX_AGE_CLASSES)
  }
  const ageReason = (pl) => ({
    type: 'klassen',
    text: `schon in ${pl.ageClasses.slice(0, MAX_AGE_CLASSES).map((c) => CAT_LABEL[c]).join(' und ')} eingesetzt (max. ${MAX_AGE_CLASSES} Altersklassen)`,
  })

  // Verstöße: chronologisch jeden Einsatz prüfen
  const violations = []
  for (const e of entries) {
    for (const p of e.roster) {
      const key = nameKey(p.name)
      const pl = players.get(key)
      const reasons = []
      if (!pl.youth)
        for (const higher of teams.filter((t) => t.rank < e.rank)) {
          const seq = teamEntries(higher.name, e.game).map((x) => inRoster(x, key))
          if (evaluate(seq).status === STATUS.LOCKED)
            reasons.push({ type: 'fest', team: higher.name, text: `festgespielt in ${higher.name}` })
        }
      const allowed = pl.youth ? Math.max(0, MAX_TEAMS_YOUTH - pl.youthTeams.length) : MAX_TEAMS
      if (pl.teamOrder.indexOf(e.team) >= allowed) {
        const before = [...pl.teamOrder.slice(0, allowed), ...pl.youthTeams.map((y) => y.team)]
        reasons.push({
          type: 'teams',
          text: pl.youth
            ? `Jugendspielerin, schon in ${before.join(', ')} eingesetzt (max. ${MAX_TEAMS_YOUTH} Mannschaften inkl. Jugend)`
            : `schon in ${before.join(' und ')} eingesetzt (max. ${MAX_TEAMS} Mannschaften)`,
        })
      }
      if (pl.forbiddenCats.includes('F')) reasons.push(ageReason(pl))
      if (reasons.length)
        violations.push({ game: e.game, team: e.team, player: p.name, playerKey: key, nr: p.nr, reasons })
    }
  }
  // Jugend-Einsätze in einer unerlaubten (dritten) Altersklasse
  for (const pl of players.values())
    for (const a of pl.youthApps)
      if (pl.forbiddenCats.includes(a.cat))
        violations.push({ game: a.game, team: a.team, label: `${a.team} (${CAT_LABEL[a.cat]})`, player: pl.name, playerKey: pl.key, nr: a.nr, reasons: [ageReason(pl)] })
  violations.sort((a, b) => when(a.game).localeCompare(when(b.game)))

  // Aktueller Status je Spielerin und höherer Mannschaft
  const result = [...players.values()].map((pl) => {
    const perTeam = teams.map((t) => {
      const seq = teamEntries(t.name).map((x) => inRoster(x, pl.key))
      const played = seq.filter(Boolean).length
      // In der untersten Mannschaft kann man sich nicht festspielen, Jugendspielerinnen nie
      const ev =
        !pl.youth && t.rank < lowestRank && played ? evaluate(seq) : { status: STATUS.FREE, hint: null, lockedAt: null }
      return { team: t.name, rank: t.rank, sequence: seq, played, ...ev }
    })
    // Alle Einsätze chronologisch (Frauen + Jugend), mit Markierung der Spiele, die zum Festspielen führten
    const locking = new Set()
    for (const t of perTeam)
      if (t.lockedAt) {
        const te = teamEntries(t.team)
        for (const i of t.lockedAt) locking.add(te[i].game.gID + '|' + t.team)
      }
    const appearances = [
      ...entries
        .filter((e) => inRoster(e, pl.key))
        .map((e) => ({
          game: e.game,
          team: e.team,
          label: e.team,
          nr: e.roster.find((p) => nameKey(p.name) === pl.key)?.nr,
          locking: locking.has(e.game.gID + '|' + e.team),
        })),
      ...pl.youthApps.map((a) => ({ game: a.game, team: a.team, label: `${a.team} (${a.cat})`, cat: a.cat, nr: a.nr, locking: false })),
    ].sort((a, b) => when(a.game).localeCompare(when(b.game)))
    const lockedIn = perTeam.filter((x) => x.status === STATUS.LOCKED)
    const top = lockedIn[0] // höchste Mannschaft, in der sie fest ist
    const blocked = top ? teams.filter((t) => t.rank > top.rank).map((t) => t.name) : []
    const pv = violations.filter((v) => v.playerKey === pl.key)
    const { youthApps, ...rest } = pl
    return {
      ...rest,
      appearances,
      perTeam,
      status: top ? STATUS.LOCKED : STATUS.FREE,
      lockedIn: top?.team ?? null,
      blocked,
      hints: perTeam.filter((x) => x.hint),
      violations: pv.length,
    }
  })

  const order = (p) => (p.violations ? 0 : p.status === STATUS.LOCKED ? 1 : p.hints.length ? 2 : 3)
  result.sort((a, b) => order(a) - order(b) || a.name.localeCompare(b.name, 'de'))

  return { teams, entries, players: result, violations }
}
