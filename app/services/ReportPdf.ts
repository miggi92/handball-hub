// Gemeinsame Bausteine der teilbaren PDFs (Gegneranalyse, Spielbericht) auf Basis von jsPDF.
import { jsPDF } from 'jspdf'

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
