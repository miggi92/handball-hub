// Baut aus den berechneten Kennzahlen ein kompaktes Datenblatt (Text) für die KI-Zusammenfassung.
// Nur Zahlen und Notizen, die die App selbst hat – die KI soll daraus formulieren, nichts dazuerfinden.
import type { LeagueRank } from '../analysis/LeagueRanks'
import { SEGMENT_LABELS } from '../analysis/format'
import type { Record3, TeamSeason } from '../analysis/types'
import type { GameReportModel } from '../report/GameReport'
import type { LiveReportModel, LiveSideReport } from '../report/LiveReport'
import type { OpponentReportModel } from '../report/OpponentReport'
import type { KeeperLine } from '../shotcharts/GoalkeeperStats'
import type { PlayerShots } from '../shotcharts/ShotStats'
import { SHOT_ZONES } from '../shotcharts/types'

export interface GameFactsInput {
  model: GameReportModel
  live?: LiveReportModel | null
  /** Saison der eigenen Mannschaft (Vergleich mit dem Schnitt) */
  ownSeason?: TeamSeason | null
}

export interface DuelNote {
  date: string
  score: string | null
  rating: number | null
  notes: string | null
}

export interface OpponentFactsInput {
  model: OpponentReportModel
  /** Liga-Vergleich des Gegners */
  ranks?: LeagueRank[]
  oppSeason?: TeamSeason | null
  /** Würfe des Gegners aus Wurfbildern (je Rückennummer) */
  shooters?: (PlayerShots & { name: string | null })[]
  /** gegnerische Torhüter:innen, gemessen an unseren Würfen */
  keepers?: (KeeperLine & { name: string | null })[]
  /** Notizen des Trainerteams zu früheren Duellen */
  duelNotes?: DuelNote[]
}

const de = (n: number) => n.toLocaleString('de-DE')
/** pro Spiel, eine Nachkommastelle */
const pg = (a: number, n: number) => de(n ? Math.round((a / n) * 10) / 10 : 0)
const rec = (r: Record3) => `${r.won} Siege, ${r.draw} Unentschieden, ${r.lost} Niederlagen`
const corner = (c: string | null) => (c ? c.replace('-', ' ') : null)

export class AiFacts {
  /** Obergrenze, damit die Anfrage klein bleibt */
  static readonly MAX_LENGTH = 30_000

  static game(i: GameFactsInput): string {
    const m = i.model
    const out: string[] = []
    out.push(`# Spiel ${m.home} – ${m.guest}`, `Liga: ${m.league}; Datum: ${m.date}; Sicht: ${m.own} (Gegner: ${m.opp})`)
    out.push(`Endstand ${m.score ?? 'unbekannt'}${m.halftime ? `, Halbzeit ${m.halftime}` : ''} (Heim zuerst: ${m.home})`)
    if (m.insights.length) out.push('', '## Automatische Bewertung', ...m.insights.map((x) => `- [${x.tone === 'good' ? 'gut' : x.tone === 'bad' ? 'schlecht' : 'neutral'}] ${x.text}`))
    if (m.compare.length) out.push('', `## Vergleich (${m.own} | ${m.opp})`, ...m.compare.map((c) => `- ${c.label}: ${c.own} | ${c.opp}`))
    if (m.leadChanges || m.ties) out.push(`- Führungswechsel: ${m.leadChanges}, Gleichstände: ${m.ties}`)
    if (m.segments.own.length) {
      out.push('', `## Tore je 10 Minuten (${m.own} : ${m.opp})`, SEGMENT_LABELS.map((l, k) => `${l} ${m.segments.own[k]}:${m.segments.opp[k]}`).join('; '))
    }
    if (m.timeouts.length) out.push(`Auszeiten: ${m.timeouts.map((t) => `${Math.floor(t.t / 60)}' ${t.own ? m.own : m.opp}`).join(', ')}`)
    for (const t of m.teams) {
      const scorers = t.players.filter((p) => p.goals || p.twoMin || p.disq)
      if (!scorers.length) continue
      out.push('', `## Spieler:innen ${t.name}`)
      for (const p of scorers) {
        const extra = [p.position, ...p.tags].filter(Boolean).join(', ')
        out.push(`- #${p.nr} ${p.name}${extra ? ` (${extra})` : ''}: ${p.goals} Tore, 7m ${p.sevenM}${p.twoMin ? `, ${p.twoMin}× 2 Min` : ''}${p.disq ? ', Rot' : ''}`)
      }
    }
    if (i.live?.hasShots) out.push('', ...AiFacts.live(i.live))
    if (i.ownSeason) out.push('', ...AiFacts.seasonShort(i.ownSeason, `Saisonschnitt ${m.own}`))
    if (m.rating != null || m.notes) {
      out.push('', '## Notizen des Trainerteams')
      if (m.rating != null) out.push(`Bewertung: ${m.rating} von 5 Sternen`)
      if (m.notes) out.push(m.notes)
    }
    return AiFacts.cap(out)
  }

  static opponent(i: OpponentFactsInput): string {
    const m = i.model
    const out: string[] = []
    out.push(`# Gegner ${m.opponent} (eigene Mannschaft: ${m.own})`, `Liga: ${m.league}; Stand: ${m.created}`)
    if (m.table) out.push(`Tabelle: Platz ${m.table.rank}, ${m.table.points} Punkte, Tore ${m.table.goals}, ${m.table.played} Spiele`)
    if (m.nextDuel) out.push(`Nächstes Duell: ${m.nextDuel.date} ${m.nextDuel.time}, ${m.nextDuel.home} – ${m.nextDuel.guest}`)
    if (m.duels.length) out.push(`Bisherige Duelle: ${m.duels.map((d) => `${d.date} ${d.home} – ${d.guest} ${d.score}`).join('; ')}`)
    if (m.form.length) out.push(`Form (älteste zuerst): ${m.form.map((f) => `${f.result} ${f.score} ${f.home ? 'gegen' : 'bei'} ${f.opponent}`).join('; ')}`)
    out.push('', '## Auf einen Blick', ...m.keyPoints.map((p) => `- ${p}`))
    if (m.metrics.length) {
      out.push('', `## Vergleich (${m.own} | ${m.opponent})`)
      const v = (n: number | null, unit: string) => (n == null ? '–' : `${de(n)}${unit === '%' ? ' %' : ''}`)
      for (const x of m.metrics) out.push(`- ${x.label}: ${v(x.own, x.unit)} | ${v(x.opp, x.unit)} (${x.better === 'high' ? 'mehr ist besser' : 'weniger ist besser'})`)
    }
    if (m.segments.scored.opp.length) {
      out.push('', `## Tore je 10 Minuten im Schnitt, ${m.opponent} (erzielt : kassiert)`)
      out.push(SEGMENT_LABELS.map((l, k) => `${l} ${de(m.segments.scored.opp[k] ?? 0)}:${de(m.segments.conceded.opp[k] ?? 0)}`).join('; '))
    }
    if (i.ranks?.length) {
      out.push('', `## Liga-Vergleich ${m.opponent} (Platz von Mannschaften, Liga-Schnitt)`)
      for (const r of i.ranks) if (r.rank != null) out.push(`- ${r.label}: ${de(r.value!)}${r.unit ? ' %' : ''}, Platz ${r.rank}/${r.of}, Schnitt ${r.avg != null ? `${de(r.avg)}${r.unit ? ' %' : ''}` : '–'}`)
    }
    if (i.oppSeason?.more) {
      const x = i.oppSeason.more
      out.push('', '## Weitere Kennzahlen des Gegners')
      if (x.penaltySegments.some(Boolean)) out.push(`- Zeitstrafen je 10 Minuten (Summe Saison): ${SEGMENT_LABELS.map((l, k) => `${l} ${x.penaltySegments[k]}`).join('; ')}`)
      if (x.scoredFirst.won + x.scoredFirst.draw + x.scoredFirst.lost) out.push(`- Nach eigenem ersten Tor: ${rec(x.scoredFirst)}; nach kassiertem ersten Tor: ${rec(x.concededFirst)}`)
      out.push(`- Heim ${pg(x.home.goalsFor, x.home.played)}:${pg(x.home.goalsAgainst, x.home.played)}, auswärts ${pg(x.away.goalsFor, x.away.played)}:${pg(x.away.goalsAgainst, x.away.played)} Tore pro Spiel`)
    }
    out.push('', `## Spieler:innen ${m.opponent} (Saison)`)
    for (const p of m.players) {
      const extra = [p.position, ...p.tags].filter(Boolean).join(', ')
      out.push(`- #${p.nr} ${p.name}${extra ? ` (${extra})` : ''}: ${p.goals} Tore in ${p.games} Spielen (${de(p.perGame)}/Spiel), 7m ${p.sevenM}${p.twoMin ? `, ${p.twoMin}× 2 Min` : ''}${p.notes ? `; Notiz Trainerteam: ${p.notes}` : ''}`)
    }
    const form = i.oppSeason?.players.filter((p) => p.recent?.some((g) => g != null)).slice(0, 8)
    if (form?.length) out.push(`Form letzte Spiele (Tore, älteste zuerst): ${form.map((p) => `${p.name} ${p.recent!.map((g) => g ?? '–').join('·')}`).join('; ')}`)
    if (m.positions.some((p) => p.position !== 'unbekannt')) out.push(`Tore nach Position: ${m.positions.map((p) => `${p.label} ${p.goals}`).join(', ')}`)
    if (i.shooters?.length) {
      out.push('', `## Würfe des Gegners aus euren Wurfbildern`)
      for (const s of i.shooters.slice(0, 12)) {
        out.push(`- #${s.nr}${s.name ? ` ${s.name}` : ''}: ${s.goals}/${s.shots} Tore${s.quote != null ? ` (${s.quote} %)` : ''}, meist von ${s.mainZone ? SHOT_ZONES[s.mainZone] : '–'}, Lieblingsecke ${corner(s.mainCorner) ?? '–'}`)
      }
    }
    if (i.keepers?.some((k) => k.faced)) {
      out.push('', `## Torhüter:innen ${m.opponent} (aus euren live erfassten Würfen)`)
      for (const k of i.keepers) out.push(`- ${k.nr ? `#${k.nr}${k.name ? ` ${k.name}` : ''}` : 'ohne Angabe'}: ${k.saves} Paraden bei ${k.faced} Würfen aufs Tor (${k.quote ?? '–'} %), schwächste Ecke ${corner(k.weakCorner) ?? '–'}, stärkste ${corner(k.strongCorner) ?? '–'}, schwächste Wurfzone ${k.weakZone ? SHOT_ZONES[k.weakZone] : '–'}, 7m ${k.sevenM.saves}/${k.sevenM.faced} gehalten`)
    }
    const notes = i.duelNotes?.filter((n) => n.notes || n.rating != null)
    if (notes?.length) {
      out.push('', '## Notizen des Trainerteams zu früheren Duellen')
      for (const n of notes) out.push(`- ${n.date}${n.score ? ` (${n.score})` : ''}${n.rating != null ? `, Bewertung ${n.rating}/5` : ''}: ${n.notes ?? ''}`)
    }
    return AiFacts.cap(out)
  }

  private static live(l: LiveReportModel): string[] {
    const side = (r: LiveSideReport) => {
      const lines = [`${r.name}: ${r.tally.shots} Würfe erfasst, ${r.tally.goals} Tore${r.tally.quote != null ? ` (${r.tally.quote} %)` : ''}${r.coverage != null ? `, ${r.coverage} % der Tore erfasst` : ''}`]
      for (const p of r.players.slice(0, 8)) {
        lines.push(`  - #${p.nr}${p.name ? ` ${p.name}` : ''}: ${p.goals}/${p.shots}, meist von ${p.mainZone ? SHOT_ZONES[p.mainZone] : '–'}`)
      }
      for (const k of r.keepers) {
        lines.push(`  - Torhüter:in ${k.nr ? `#${k.nr}${k.name ? ` ${k.name}` : ''}` : 'ohne Angabe'}: ${k.saves}/${k.faced} gehalten (${k.quote ?? '–'} %), schwächste Ecke ${corner(k.weakCorner) ?? '–'}`)
      }
      return lines
    }
    return ['## Live-Erfassung (Würfe, Torhüter:innen)', ...side(l.own), ...side(l.opp)]
  }

  private static seasonShort(s: TeamSeason, title: string): string[] {
    const n = Math.max(1, s.played)
    const lines = [`## ${title}`, `${s.played} Spiele, ${rec(s)}; ${pg(s.goalsFor, n)}:${pg(s.goalsAgainst, n)} Tore pro Spiel`]
    if (s.withReport) lines.push(`2 Min pro Spiel ${pg(s.twoMin, s.withReport)}, 7m-Quote ${s.sevenMAttempts ? Math.round((s.sevenMGoals / s.sevenMAttempts) * 100) : '–'} %`)
    return lines
  }

  private static cap(lines: string[]) {
    const text = lines.join('\n')
    return text.length > AiFacts.MAX_LENGTH ? `${text.slice(0, AiFacts.MAX_LENGTH)}\n…(gekürzt)` : text
  }
}
