// Gemeinsame Bausteine der teilbaren PDFs (Gegneranalyse, Spielbericht) auf Basis von jsPDF.
import { jsPDF } from 'jspdf'
import { COURT_SVG, SHOT_COLORS } from '~/utils/shots'
import { GOAL_CORNERS, SHOT_RESULTS, ShotGeometry, type AiSummary, type KeeperLine, type Shot, type ShotResult } from '#shared'

export type RGB = [number, number, number]
export const C = {
  navy: [11, 37, 69] as RGB,
  own: [224, 122, 31] as RGB,
  opp: [47, 111, 176] as RGB,
  text: [15, 23, 42] as RGB,
  muted: [100, 116, 139] as RGB,
  grid: [226, 232, 240] as RGB,
  soft: [241, 245, 249] as RGB,
  white: [255, 255, 255] as RGB,
  good: [22, 163, 74] as RGB,
  bad: [220, 38, 38] as RGB,
}
export const PAGE = { w: 210, h: 297, m: 14 }
export const CONTENT_W = PAGE.w - 2 * PAGE.m

export abstract class ReportPdf {
  protected readonly doc = new jsPDF({ unit: 'mm', format: 'a4' })
  protected y = PAGE.m

  protected abstract draw(): void

  render(): jsPDF {
    this.draw()
    this.footer()
    return this.doc
  }

  blob(): Blob {
    return this.render().output('blob')
  }

  /** Dunkler Kopf mit Marke, Art des Berichts, Titel und Unterzeile */
  protected header(kind: string, created: string, title: string, line: string) {
    const d = this.doc
    d.setFillColor(...C.navy)
    d.rect(0, 0, PAGE.w, 34, 'F')
    d.setFillColor(...C.own)
    d.rect(0, 34, PAGE.w, 1.2, 'F')
    this.font(9, 'bold', C.white)
    d.text('TRAINER', PAGE.m, 11)
    const tw = d.getTextWidth('TRAINER')
    d.setTextColor(...C.own)
    d.text('BANK', PAGE.m + tw, 11)
    this.font(9, 'normal', [203, 213, 225])
    d.text(kind, PAGE.m + tw + d.getTextWidth('BANK') + 3, 11)
    d.text(`Stand ${ReportPdf.date(created)}`, PAGE.w - PAGE.m, 11, { align: 'right' })
    this.font(20, 'bold', C.white)
    d.text(this.fit(title, CONTENT_W), PAGE.m, 22)
    this.font(9.5, 'normal', [203, 213, 225])
    d.text(this.fit(line, CONTENT_W), PAGE.m, 29)
    this.y = 43
  }

  protected footer() {
    const d = this.doc
    const pages = d.getNumberOfPages()
    for (let i = 1; i <= pages; i++) {
      d.setPage(i)
      this.font(7.5, 'normal', C.muted)
      d.text('Daten: handball4all · erstellt mit Trainerbank', PAGE.m, PAGE.h - 7)
      d.text(`Seite ${i} von ${pages}`, PAGE.w - PAGE.m, PAGE.h - 7, { align: 'right' })
    }
  }

  /** Aufzählung mit farbigem Punkt je Zeile */
  protected bullets(items: { text: string; color: RGB }[]) {
    const d = this.doc
    for (const it of items) {
      this.font(9.5, 'normal', C.text)
      const lines = d.splitTextToSize(it.text, CONTENT_W - 5) as string[]
      this.ensure(lines.length * 4.4 + 1.5)
      d.setFillColor(...it.color)
      d.circle(PAGE.m + 1.2, this.y - 1.1, 0.8, 'F')
      d.text(lines, PAGE.m + 5, this.y)
      this.y += lines.length * 4.4 + 1.5
    }
    this.y += 3
  }

  /** Zwei Balken je Phase (eigene/Gegner) nebeneinander */
  protected groupedBars(label: string, labels: string[], v: { own: number[]; opp: number[] }, x0: number, w: number, h: number) {
    const d = this.doc
    const top = this.y + 2
    const bottom = top + h
    const max = Math.max(1, ...v.own, ...v.opp)
    this.font(8.5, 'bold', C.text)
    if (label) d.text(label, x0, this.y)
    d.setDrawColor(...C.grid)
    d.setLineWidth(0.3)
    d.line(x0, bottom, x0 + w, bottom)
    const slot = w / labels.length
    const both = v.own.length > 0
    const bw = both ? Math.min(4, slot / 2 - 1) : Math.min(6, slot - 3)
    labels.forEach((l, i) => {
      const cx = x0 + slot * i + slot / 2
      const bars: [number, RGB][] = both ? [[v.own[i] ?? 0, C.own], [v.opp[i] ?? 0, C.opp]] : [[v.opp[i] ?? 0, C.opp]]
      bars.forEach(([val, color], bi) => {
        const bh = (val / max) * (h - 5)
        const bx = both ? cx - bw - 0.3 + bi * (bw + 0.6) : cx - bw / 2
        d.setFillColor(...color)
        if (bh > 0) d.roundedRect(bx, bottom - bh, bw, bh, 0.5, 0.5, 'F')
        this.font(6.5, 'normal', C.muted)
        d.text(val.toLocaleString('de-DE'), bx + bw / 2, bottom - bh - 1, { align: 'center' })
      })
      this.font(6.5, 'normal', C.muted)
      d.text(l, cx, bottom + 3.5, { align: 'center' })
    })
  }

  /** Legende für Wurfgrafiken (Farbe = Ergebnis, Kreis/Kreuz im Tor) */
  protected shotLegend(shots: Shot[]) {
    const d = this.doc
    let x = PAGE.m
    this.font(8, 'normal', C.muted)
    const open = shots.some((s) => s.result === 'unknown')
    for (const [k, label] of Object.entries(SHOT_RESULTS) as [ShotResult, string][]) {
      if (k === 'unknown' && !open) continue
      d.setFillColor(...ReportPdf.rgb(SHOT_COLORS[k]))
      d.circle(x + 1.3, this.y - 1, 1.3, 'F')
      d.text(label, x + 3.6, this.y)
      x += d.getTextWidth(label) + 9
    }
    // Helvetica kennt ○/× nicht -> Kreis und Kreuz selbst zeichnen
    d.setDrawColor(...C.muted)
    d.setLineWidth(0.3)
    d.circle(x + 1.1, this.y - 1, 1, 'S')
    d.text('Tor', x + 3, this.y)
    x += d.getTextWidth('Tor') + 6
    d.line(x, this.y - 2, x + 2, this.y)
    d.line(x, this.y, x + 2, this.y - 2)
    d.text('kein Tor', x + 3, this.y)
    if (open) {
      x += d.getTextWidth('kein Tor') + 6
      d.setFillColor(...C.muted)
      d.circle(x + 0.8, this.y - 1, 0.7, 'F')
      d.text('offen', x + 2.5, this.y)
    }
    this.y += 5
  }

  /** Spielfeld + Tor wie in der App zeichnen; gibt die Höhe in mm zurück */
  protected court(x0: number, y0: number, width: number, shots: Shot[]) {
    const d = this.doc
    const vb = COURT_SVG.viewBox
    const k = width / vb.w
    const X = (x: number) => x0 + (x - vb.x) * k
    const Y = (y: number) => y0 + (y - vb.y) * k
    const g = COURT_SVG.goal
    d.setFillColor(...C.soft)
    d.roundedRect(X(g.left - 3), Y(g.top - 2), (g.right - g.left + 6) * k, (g.bottom - g.top + 2) * k, 0.8, 0.8, 'F')
    d.setFillColor(...C.white)
    d.setDrawColor(...C.text)
    d.setLineWidth(0.35)
    d.rect(X(g.left), Y(g.top), (g.right - g.left) * k, (g.bottom - g.top) * k, 'FD')
    d.setDrawColor(...C.muted)
    d.setLineWidth(0.25)
    d.lines([[0, -13 * k], [20 * k, 0], [0, 13 * k]], X(-10), Y(13), [1, 1], 'S')
    const poly = (pts: { x: number; y: number }[]) => {
      for (let i = 1; i < pts.length; i++) d.line(X(pts[i - 1]!.x), Y(pts[i - 1]!.y), X(pts[i]!.x), Y(pts[i]!.y))
    }
    poly(ShotGeometry.arc(6))
    d.setLineDashPattern([0.8, 0.6], 0)
    poly(ShotGeometry.arc(9))
    d.setLineDashPattern([], 0)
    d.line(X(-0.5), Y(7), X(0.5), Y(7))
    for (const s of shots) {
      const c = ReportPdf.rgb(SHOT_COLORS[s.result])
      const from = s.sevenM ? ShotGeometry.SEVEN_M : s
      d.setDrawColor(...c)
      d.setFillColor(...c)
      d.setLineWidth(0.25)
      d.circle(X(from.x), Y(from.y), 0.5, 'F')
      if (s.gx == null || s.gy == null) continue
      const t = COURT_SVG.toGoal(s.gx, s.gy)
      d.line(X(from.x), Y(from.y), X(t.x), Y(t.y))
      d.setLineWidth(0.35)
      const r = Math.max(0.6, 0.25 * k)
      if (s.result === 'unknown') d.circle(X(t.x), Y(t.y), r * 0.7, 'F')
      else if (s.result === 'goal') d.circle(X(t.x), Y(t.y), r, 'S')
      else {
        d.line(X(t.x) - r, Y(t.y) - r, X(t.x) + r, Y(t.y) + r)
        d.line(X(t.x) - r, Y(t.y) + r, X(t.x) + r, Y(t.y) - r)
      }
    }
    return vb.h * k
  }

  /** KI-Zusammenfassung: Überschrift, Text, Abschnitte mit Stichpunkten, Hinweis */
  protected aiSummary(s: AiSummary, title: string) {
    const d = this.doc
    this.title(title, `KI-generiert am ${new Date(s.createdAt).toLocaleDateString('de-DE')} – bitte prüfen`, 24)
    this.font(10.5, 'bold', C.text)
    const head = d.splitTextToSize(s.headline, CONTENT_W) as string[]
    d.text(head, PAGE.m, this.y)
    this.y += head.length * 4.8 + 1
    this.font(9, 'normal', C.text)
    for (const line of d.splitTextToSize(s.text, CONTENT_W) as string[]) {
      this.ensure(4.3)
      d.text(line, PAGE.m, this.y)
      this.y += 4.3
    }
    for (const sec of s.sections) {
      this.y += 2
      this.ensure(10)
      this.font(8.5, 'bold', C.navy)
      d.text(sec.title, PAGE.m, this.y)
      this.y += 4.3
      for (const item of sec.items) {
        this.font(9, 'normal', C.text)
        const lines = d.splitTextToSize(item, CONTENT_W - 5) as string[]
        this.ensure(lines.length * 4.2)
        d.setFillColor(...C.navy)
        d.circle(PAGE.m + 1.2, this.y - 1.1, 0.6, 'F')
        d.text(lines, PAGE.m + 4, this.y)
        this.y += lines.length * 4.2 + 0.6
      }
    }
    this.y += 5
  }

  /** Tabelle der Torhüter:innen (Mannschaft, Nummer/Name, Würfe aufs Tor, Paraden, Quote, 7m, schwächste Ecke) */
  protected keeperTable(rows: (KeeperLine & { name: string | null; team: string; color: RGB })[]) {
    const d = this.doc
    const cols: [string, number, 'left' | 'right'][] = [['Mannschaft', 0, 'left'], ['Torhüter:in', 44, 'left'], ['aufs Tor', 112, 'right'], ['Paraden', 128, 'right'], ['Quote', 142, 'right'], ['7m', 154, 'right'], ['schwach', 158, 'left']]
    const head = () => {
      this.font(7.5, 'bold', C.muted)
      for (const [hd, x, a] of cols) d.text(hd, PAGE.m + x, this.y, { align: a })
      this.y += 4.5
    }
    head()
    const corner = (c: string | null) => (c ? c.replace('-', ' ') : '–')
    for (const k of rows) {
      if (this.ensure(5)) head()
      this.font(8, 'normal', k.color)
      d.text(this.fit(k.team, 42), PAGE.m, this.y)
      this.font(8, 'normal', C.text)
      d.text(this.fit(k.nr ? `#${k.nr} ${k.name ?? ''}` : 'ohne Angabe', 66), PAGE.m + 44, this.y)
      d.text(String(k.faced), PAGE.m + 112, this.y, { align: 'right' })
      d.text(String(k.saves), PAGE.m + 128, this.y, { align: 'right' })
      this.font(8, 'bold', C.text)
      d.text(k.quote != null ? `${k.quote} %` : '–', PAGE.m + 142, this.y, { align: 'right' })
      this.font(8, 'normal', C.text)
      d.text(k.sevenM.faced ? `${k.sevenM.saves}/${k.sevenM.faced}` : '–', PAGE.m + 154, this.y, { align: 'right' })
      d.text(this.fit(corner(k.weakCorner), CONTENT_W - 158), PAGE.m + 158, this.y)
      this.y += 4.6
    }
    this.y += 3
  }

  /** Ecken-Raster (3×3) nebeneinander, je eines pro Tor */
  protected keeperGrids(grids: { label: string; color: RGB; line: KeeperLine }[]) {
    const d = this.doc
    const w = 60
    this.ensure(w * (2 / 3) + 16)
    grids.forEach((g, i) => {
      const x = PAGE.m + i * (w + 16)
      this.font(8.5, 'bold', g.color)
      d.text(this.fit(g.label, w), x, this.y)
      this.cornerGrid(x, this.y + 2, w, g.line)
    })
    this.y += w * (2 / 3) + 6
    this.font(7.5, 'normal', C.muted)
    d.text('Paradenquote je Ecke aus Sicht der Werfer:in (gehalten/aufs Tor); grün = viel gehalten, rot = viel drin, blass = unter 3 Würfe.', PAGE.m, this.y)
    this.y += 7
  }

  private cornerGrid(x0: number, y0: number, w: number, k: KeeperLine) {
    const d = this.doc
    const cw = w / 3
    const ch = (w * (2 / 3)) / 3
    d.setDrawColor(...C.muted)
    d.setLineWidth(1)
    d.lines([[0, -3 * ch], [w, 0], [0, 3 * ch]], x0, y0 + 3 * ch, [1, 1], 'S')
    GOAL_CORNERS.forEach((c, i) => {
      const x = x0 + (i % 3) * cw
      const y = y0 + Math.floor(i / 3) * ch
      const t = k.corners[c]
      const q = t?.quote ?? null
      const full: RGB = q == null ? C.soft : (C.bad.map((v, j) => Math.round(v + (C.good[j]! - v) * (q / 100))) as RGB)
      // unter 3 Würfen blasser
      const fill = t && t.faced < 3 ? (full.map((v) => Math.round(v + (255 - v) * 0.45)) as RGB) : full
      d.setFillColor(...fill)
      d.rect(x + 0.4, y + 0.4, cw - 0.8, ch - 0.8, 'F')
      if (!t) return
      this.font(8, 'bold', C.white)
      d.text(`${q} %`, x + cw / 2, y + ch / 2, { align: 'center' })
      this.font(6.5, 'normal', C.white)
      d.text(`${t.saves}/${t.faced}`, x + cw / 2, y + ch / 2 + 3, { align: 'center' })
    })
  }

  /** Farblegende eigene Mannschaft / Gegner */
  protected legend(own: string, opp: string) {
    const d = this.doc
    let x = PAGE.m
    for (const [label, color] of [[own, C.own], [opp, C.opp]] as const) {
      d.setFillColor(...color)
      d.roundedRect(x, this.y - 2.4, 2.8, 2.8, 0.5, 0.5, 'F')
      this.font(8, 'normal', C.muted)
      d.text(label, x + 4, this.y)
      x += 4 + d.getTextWidth(label) + 7
    }
    this.y += 5
  }

  /** Abschnittstitel; need = Platz, der mit dem Titel zusammenbleiben soll */
  protected title(text: string, sub?: string, need = 11) {
    this.ensure(7 + need)
    const d = this.doc
    this.font(12.5, 'bold', C.navy)
    d.text(text, PAGE.m, this.y)
    if (sub) {
      this.font(8, 'normal', C.muted)
      d.text(this.fit(sub, CONTENT_W - d.getTextWidth(text) - 4), PAGE.w - PAGE.m, this.y, { align: 'right' })
    }
    d.setDrawColor(...C.grid)
    d.setLineWidth(0.3)
    d.line(PAGE.m, this.y + 1.8, PAGE.w - PAGE.m, this.y + 1.8)
    this.y += 7
  }

  /** Neue Seite, falls nicht mehr genug Platz ist; true = Seite gewechselt */
  protected ensure(height: number) {
    if (this.y + height <= PAGE.h - 14) return false
    this.newPage()
    return true
  }

  protected newPage() {
    this.doc.addPage()
    this.y = PAGE.m + 4
  }

  protected font(size: number, style: 'normal' | 'bold' | 'italic', color: RGB) {
    this.doc.setFont('helvetica', style)
    this.doc.setFontSize(size)
    this.doc.setTextColor(...color)
  }

  /** Text auf Breite kürzen (mit …) */
  protected fit(text: string, width: number) {
    if (this.doc.getTextWidth(text) <= width) return text
    let t = text
    while (t.length > 1 && this.doc.getTextWidth(t + '…') > width) t = t.slice(0, -1)
    return t.trimEnd() + '…'
  }

  static rgb(hex: string): RGB {
    const n = Number.parseInt(hex.slice(1), 16)
    return [(n >> 16) & 255, (n >> 8) & 255, n & 255]
  }

  static date(iso: string, long = false) {
    return new Date(iso + 'T12:00:00').toLocaleDateString('de-DE', long ? { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' } : { weekday: 'short', day: '2-digit', month: '2-digit', year: '2-digit' })
  }
}
