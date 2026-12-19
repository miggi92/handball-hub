import type { ParsedReport, TeamLabels } from '../types'
import { EventParser } from './EventParser'
import { RosterParser } from './RosterParser'

/**
 * Liest einen handball4all-Spielbericht (Text des PDFs):
 * https://spo.handball4all.de/misc/sboPublicReports.php?sGID=…
 *
 * Seite 1: Spieldaten · Seite 2: Mannschaftslisten · Seite 3+: Spielverlauf.
 * Format-Details: .agents/h4a-datenquelle.md
 */
export class ReportParser {
  private readonly lines: string[]

  constructor(text: string) {
    this.lines = text.split(/\r?\n/).map((l) => l.trim()).filter(Boolean)
  }

  /** @param labels Kurznamen aus dem Spielplan – helfen bei der Zuordnung der Ereignisse */
  static parse(text: string, labels?: TeamLabels): ParsedReport | null {
    return new ReportParser(text).parse(labels)
  }

  parse(labels: TeamLabels = {}): ParsedReport | null {
    const homeIdx = this.find(/^Heim:\s/)
    const guestIdx = this.find(/^Gast:\s/, homeIdx)
    if (homeIdx < 0 || guestIdx < 0) return null
    const flowIdx = this.find(/^Spielverlauf$/)

    const rosters = new RosterParser()
    const home = rosters.parse(this.lines[homeIdx]!.replace(/^Heim:\s*/, ''), this.block(this.headerEnd(homeIdx), guestIdx))
    const guest = rosters.parse(
      this.lines[guestIdx]!.replace(/^Gast:\s*/, ''),
      this.block(this.headerEnd(guestIdx), flowIdx > 0 ? flowIdx : this.lines.length),
    )
    const events = flowIdx > 0 ? new EventParser(home, guest, labels).parse(this.lines.slice(flowIdx + 1)) : []

    const endLine = this.lines.find((l) => /^Endstand\s/.test(l)) ?? ''
    const pair = (m: RegExpExecArray | null): [number, number] | null => (m ? [Number(m[1]), Number(m[2])] : null)
    const venueLine = this.lines.find((l) => /^Spielort\s/.test(l))
    const spectators = /Zuschauer:\s*(\d+)/.exec(endLine)
    return {
      venue: venueLine ? venueLine.replace(/^Spielort\s+/, '').replace(/\s*\(\d+\)\s*$/, '') : null,
      spectators: spectators ? Number(spectators[1]) : null,
      halftime: pair(/\((\d+):(\d+)\)/.exec(endLine)),
      final: pair(/Endstand\s+(\d+):(\d+)/.exec(endLine)),
      home,
      guest,
      events,
    }
  }

  private find(re: RegExp, after = -1) {
    return this.lines.findIndex((l, i) => i > after && re.test(l))
  }

  /** Erste Zeile nach dem Tabellenkopf ("… Strafe") */
  private headerEnd(from: number) {
    const s = this.find(/^Strafe$/, from)
    return s > 0 ? s + 1 : from + 1
  }

  /** Zeilen bis zum Seitenende / nächsten Abschnitt */
  private block(from: number, to: number) {
    const out: string[] = []
    for (let i = from; i < to; i++) {
      const line = this.lines[i]!
      if (/^(Handball4all AG Seite|Presseinformation)/.test(line)) break
      out.push(line)
    }
    return out
  }
}
