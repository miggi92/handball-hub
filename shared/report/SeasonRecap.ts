// Saison-Rückblick für Social Media: Zahlen als einfache Textzeilen ("Siege: 4") zum Kopieren in ein Reel
import { avg } from '../analysis/format'
import type { SeasonPlayer, TeamSeason } from '../analysis/types'

export interface RecapLine {
  key: string
  label: string
  value: string
  hint?: string
}

export class SeasonRecap {
  /** @param km gefahrene Kilometer (SeasonTravel), null = nicht berechenbar */
  static lines(s: TeamSeason, km: number | null = null): RecapLine[] {
    const lines: RecapLine[] = [
      { key: 'played', label: 'Spiele', value: String(s.played) },
      { key: 'won', label: 'Siege', value: String(s.won) },
      { key: 'lost', label: 'Niederlagen', value: String(s.lost) },
      { key: 'draw', label: 'Unentschieden', value: String(s.draw) },
      { key: 'goals', label: 'Tore', value: `${s.goalsFor}:${s.goalsAgainst}` },
      { key: 'goalsAvg', label: 'Tore pro Spiel', value: s.played ? avg(s.goalsFor, s.played).toLocaleString('de-DE') : '–' },
    ]
    const best = s.games.filter((g) => g.result === 'S').sort((a, b) => b.goalsFor - b.goalsAgainst - (a.goalsFor - a.goalsAgainst))[0]
    if (best) lines.push({ key: 'bestWin', label: 'Höchster Sieg', value: `${best.goalsFor}:${best.goalsAgainst} gegen ${best.opponent}` })
    // Karten, Strafen und 7m gibt es nur aus Spielberichten
    if (s.withReport)
      lines.push(
        { key: 'disq', label: 'Blaue/rote Karten', value: String(s.disq) },
        { key: 'warnings', label: 'Gelbe Karten', value: String(s.warnings), hint: 'inkl. Bank' },
        { key: 'twoMin', label: '2 Minuten', value: String(s.twoMin), hint: 'inkl. Bank' },
        { key: 'sevenM', label: '7-Meter-Tore', value: String(s.sevenMGoals), hint: `von ${s.sevenMAttempts} Versuchen` },
        {
          key: 'sevenMSaved',
          label: 'Gehaltene 7-Meter',
          value: String(s.sevenMAttemptsAgainst - s.sevenMGoalsAgainst),
          hint: `von ${s.sevenMAttemptsAgainst} · alle Fehlwürfe des Gegners, auch Pfosten und daneben`,
        },
      )
    if (s.withReport) {
      lines.push(
        { key: 'scorers', label: 'Verschiedene Torschütz:innen', value: String(s.players.filter((p) => p.goals > 0).length) },
        { key: 'powerplay', label: 'Tore in Überzahl', value: String(s.goalsPowerplay) },
        { key: 'shorthanded', label: 'Tore in Unterzahl', value: String(s.goalsShorthanded) },
        { key: 'timeouts', label: 'Auszeiten', value: String(s.timeouts) },
      )
    }
    const { bestRun, droughtMax, spectators } = s.more ?? {}
    if (bestRun) lines.push({ key: 'bestRun', label: 'Längster Lauf', value: `${bestRun.goals} Tore am Stück`, hint: `gegen ${bestRun.opponent}` })
    if (droughtMax) lines.push({ key: 'drought', label: 'Längste Torflaute', value: `${Math.round(droughtMax.seconds / 60)} Minuten`, hint: `gegen ${droughtMax.opponent}` })
    if (spectators?.games) lines.push({ key: 'spectators', label: 'Zuschauer', value: spectators.total.toLocaleString('de-DE'), hint: `aus ${spectators.games} Spielen mit Angabe` })
    if (km != null) lines.push({ key: 'km', label: 'Gefahrene Kilometer', value: `ca. ${km.toLocaleString('de-DE')}`, hint: 'Auswärtsspiele hin und zurück, ein Auto' })
    return lines
  }

  /** Vorname der Person mit den meisten 7m-Toren; null bei Gleichstand oder ohne 7m-Tor */
  static topSevenM(players: SeasonPlayer[]): string | null {
    const [first, second] = [...players].sort((a, b) => b.sevenMGoals - a.sevenMGoals)
    if (!first?.sevenMGoals || first.sevenMGoals === second?.sevenMGoals) return null
    return first.name.trim().split(/\s+/)[0] ?? null
  }

  /** Fertiger Text: Titel, Leerzeile, eine Zeile je Kennzahl, danach eigene Zeilen */
  static text(title: string, lines: RecapLine[], own = '') {
    const body = [...lines.map((l) => `${l.label}: ${l.value}`), ...own.split('\n').map((l) => l.trim()).filter(Boolean)].join('\n')
    return [title.trim(), body].filter(Boolean).join('\n\n')
  }
}
