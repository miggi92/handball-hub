// Zeichnet die Gegneranalyse (OpponentReportModel) als A4-PDF.
// Nur Darstellung – Inhalte kommen fertig aus shared/report/OpponentReport.ts.
import { COURT_SVG, SHOT_COLORS } from '~/utils/shots'
import { C, CONTENT_W, PAGE, ReportPdf, type RGB } from './ReportPdf'
import { GoalkeeperStats, ImageFit, OpponentReport, SHOT_RESULTS, SHOT_ZONES, ShotGeometry, ShotStats, TeamComparison, type Shot, type ShotResult, type OpponentReportModel, type PointsStep, type ReportGame, type AiSummary } from '#shared'

/** Foto eines Wurfbild-Bogens für den Anhang */
export interface ReportImage {
  title: string
  date: string // YYYY-MM-DD
  notes: string | null
  dataUrl: string // JPEG als Data-URL
  width: number
  height: number
}

export class OpponentReportPdf extends ReportPdf {
  private readonly images: ReportImage[]
  private readonly shots: Shot[]
  private readonly roster: Map<string, string>
  private readonly ownShots: Shot[]
  private readonly summary: AiSummary | null

  constructor(
    private readonly m: OpponentReportModel,
    /** shots = Würfe des Gegners, ownShots = eigene Würfe (für die gegnerischen Torhüter:innen) */
    extras: { images?: ReportImage[]; shots?: Shot[]; ownShots?: Shot[]; roster?: Map<string, string>; summary?: AiSummary | null } = {},
  ) {
    super()
    this.ownShots = extras.ownShots ?? []
    this.summary = extras.summary ?? null
    this.images = extras.images ?? []
    this.shots = extras.shots ?? []
    this.roster = extras.roster ?? new Map()
  }

  protected draw() {
    this.cover()
    this.nextDuel()
    if (this.summary) this.aiSummary(this.summary, 'Scouting-Bericht')
    this.keyPoints()
    this.comparison()
    this.race()
    this.phases()
    this.games()
    this.players()
    this.positions()
    this.shotAnalysis()
    this.keepers()
    this.shotCharts()
  }

  /** Gegnerische Torhüter:innen, gemessen an unseren erfassten Würfen */
  private keepers() {
    const total = GoalkeeperStats.all(this.ownShots)
    if (!total.faced) return
    const rows = GoalkeeperStats.byKeeper(this.ownShots).map((k) => ({ ...k, name: k.nr ? (this.roster.get(k.nr) ?? null) : null, team: this.m.opponent, color: C.opp }))
    this.title(`Torhüter:innen ${this.m.opponent}`, `aus euren erfassten Würfen · ${total.faced} aufs Tor`, 12 + rows.length * 4.6 + 56) // Tabelle + Ecken-Raster zusammenhalten
    this.keeperTable(rows)
    this.keeperGrids([{ label: `Tor ${this.m.opponent}`, color: C.opp, line: total }])
  }

  // ---------- Abschnitte ----------

  private cover() {
    const t = this.m.table
    const line = [this.m.league, t ? `Platz ${t.rank} · ${t.points} Punkte · ${t.goals} Tore · ${t.played} Spiele` : null, `für ${this.m.own}`].filter(Boolean).join('  ·  ')
    this.header('Gegneranalyse', this.m.created, this.m.opponent, line)
  }

  private nextDuel() {
    const g = this.m.nextDuel
    if (!g) return
    const d = this.doc
    d.setFillColor(...C.soft)
    d.roundedRect(PAGE.m, this.y, CONTENT_W, 16, 2, 2, 'F')
    this.font(8, 'bold', C.muted)
    d.text(g.home === this.m.own ? 'NÄCHSTES DUELL · HEIMSPIEL' : 'NÄCHSTES DUELL · AUSWÄRTS', PAGE.m + 4, this.y + 5.5)
    this.font(11, 'bold', C.text)
    d.text(`${ReportPdf.date(g.date, true)}, ${g.time} Uhr – ${g.home} vs. ${g.guest}`, PAGE.m + 4, this.y + 10.5)
    this.font(8.5, 'normal', C.muted)
    d.text(this.fit(g.venue || 'Halle noch offen', CONTENT_W - 8), PAGE.m + 4, this.y + 14.2)
    this.y += 22
  }

  private keyPoints() {
    if (!this.m.keyPoints.length) return
    this.title('Auf einen Blick')
    this.bullets(this.m.keyPoints.map((text) => ({ text, color: C.own })))
  }

  private comparison() {
    const rows = this.m.metrics.filter((r) => r.own != null || r.opp != null)
    if (!rows.length) return
    this.title(`Wir im Vergleich`, 'Saisonwerte pro Spiel')
    this.legend(this.m.own, this.m.opponent)
    const d = this.doc
    const labelW = 52
    const valueW = 16
    const barW = CONTENT_W - labelW - valueW - 30
    const fmt = (v: number | null, unit: string) => (v == null ? '–' : `${v.toLocaleString('de-DE')}${unit === '%' ? ' %' : ''}`)
    for (const r of rows) {
      this.ensure(10)
      const max = r.unit === '%' ? 100 : Math.max(r.own ?? 0, r.opp ?? 0, 0.1)
      const leader = TeamComparison.leader(r)
      this.font(9, 'normal', C.text)
      d.text(r.label, PAGE.m, this.y + 3.2)
      for (const [i, side] of (['own', 'opp'] as const).entries()) {
        const v = r[side]
        const yy = this.y + i * 4
        d.setFillColor(...(side === 'own' ? C.own : C.opp))
        d.roundedRect(PAGE.m + labelW, yy + 0.4, Math.max(0.8, ((v ?? 0) / max) * barW), 2.6, 0.6, 0.6, 'F')
        this.font(8.5, leader === side ? 'bold' : 'normal', leader === side ? C.text : C.muted)
        d.text(fmt(v, r.unit), PAGE.m + labelW + barW + valueW, yy + 2.6, { align: 'right' })
      }
      this.font(7.5, 'normal', C.muted)
      const adv = leader === 'own' ? `Vorteil ${this.m.own}` : leader === 'opp' ? `Vorteil ${this.m.opponent}` : leader === 'even' ? 'gleich' : ''
      d.text(this.fit(adv, 30), PAGE.w - PAGE.m, this.y + 4.6, { align: 'right' })
      this.y += 10
    }
    this.y += 2
  }

  private race() {
    const { own, opp } = this.m.race
    if (!own.length && !opp.length) return
    const h = 46
    this.title('Punkteverlauf', 'Punkte nach jedem Spiel', h + 8)
    if (own.length) this.legend(this.m.own, this.m.opponent)
    const d = this.doc
    const x0 = PAGE.m + 8
    const x1 = PAGE.w - PAGE.m
    const top = this.y
    const bottom = this.y + h
    const n = Math.max(own.length, opp.length, 2)
    const maxPts = Math.max(2, ...own.map((s) => s.points), ...opp.map((s) => s.points))
    const step = maxPts > 20 ? 10 : maxPts > 8 ? 4 : 2
    const x = (i: number) => x0 + (i / (n - 1)) * (x1 - x0)
    const y = (p: number) => bottom - (p / maxPts) * (bottom - top)
    d.setLineWidth(0.2)
    for (let t = 0; t <= maxPts; t += step) {
      d.setDrawColor(...C.grid)
      d.line(x0, y(t), x1, y(t))
      this.font(7, 'normal', C.muted)
      d.text(String(t), x0 - 2, y(t) + 1, { align: 'right' })
    }
    d.text('Spiel 1', x0, bottom + 4)
    d.text(`Spiel ${n}`, x1, bottom + 4, { align: 'right' })
    const line = (s: PointsStep[], color: RGB) => {
      if (!s.length) return
      d.setDrawColor(...color)
      d.setLineWidth(0.7)
      d.lines(s.slice(1).map((p, i) => [x(i + 1) - x(i), y(p.points) - y(s[i]!.points)]), x(0), y(s[0]!.points))
      this.font(7.5, 'bold', C.text)
      d.text(`${s.at(-1)!.points}`, x(s.length - 1) + 1.2, y(s.at(-1)!.points) + 1)
    }
    line(opp, C.opp)
    line(own, C.own)
    this.y = bottom + 10
  }

  private phases() {
    const s = this.m.segments
    if (!this.m.withReport || !s.scored.opp.length) return
    const h = 34
    this.title('Tore nach Spielphase', 'je 10 Minuten, Schnitt pro Spiel mit Spielbericht', h + 14)
    if (s.scored.own.length) this.legend(this.m.own, this.m.opponent)
    const w = (CONTENT_W - 8) / 2
    this.groupedBars('Erzielt', s.labels, s.scored, PAGE.m, w, h)
    this.groupedBars('Kassiert', s.labels, s.conceded, PAGE.m + w + 8, w, h)
    this.y += h + 14
  }

  private games() {
    const form = this.m.form
    if (!form.length && !this.m.duels.length) return
    this.title('Form und direkte Duelle')
    const d = this.doc
    if (form.length) {
      this.font(8.5, 'bold', C.muted)
      d.text('Letzte Spiele des Gegners', PAGE.m, this.y)
      this.y += 4.5
      for (const f of form) {
        this.ensure(5)
        const color: RGB = f.result === 'S' ? C.good : f.result === 'N' ? C.bad : C.muted
        d.setFillColor(...color)
        d.roundedRect(PAGE.m, this.y - 3.2, 5, 4.2, 0.8, 0.8, 'F')
        this.font(8, 'bold', C.white)
        d.text(f.result, PAGE.m + 2.5, this.y - 0.2, { align: 'center' })
        this.font(9, 'normal', C.text)
        d.text(`${f.score}  ${f.home ? 'gegen' : 'bei'} ${f.opponent}`, PAGE.m + 8, this.y)
        this.y += 5.2
      }
      this.y += 2
    }
    if (this.m.duels.length) {
      this.font(8.5, 'bold', C.muted)
      d.text(`Direkte Duelle mit ${this.m.own}`, PAGE.m, this.y)
      this.y += 4.5
      for (const g of this.m.duels) this.gameLine(g)
    }
    this.y += 3
  }

  private players() {
    const ps = this.m.players
    if (!ps.length) return
    this.title('Spieler:innen', `${this.m.withReport} von ${this.m.played} Spielen mit Spielbericht · Positionen und Infos vom Trainer`)
    const d = this.doc
    const cols = [
      { h: 'Nr', x: 0, w: 8, align: 'left' as const },
      { h: 'Name', x: 8, w: 52, align: 'left' as const },
      { h: 'Pos.', x: 60, w: 12, align: 'left' as const },
      { h: 'Info', x: 72, w: 34, align: 'left' as const },
      { h: 'Sp.', x: 112, w: 8, align: 'right' as const },
      { h: 'Tore', x: 124, w: 10, align: 'right' as const },
      { h: '/Sp.', x: 136, w: 10, align: 'right' as const },
      { h: '7m', x: 152, w: 12, align: 'right' as const },
      { h: '2 Min', x: 167, w: 10, align: 'right' as const },
      { h: 'Rot', x: CONTENT_W, w: 6, align: 'right' as const },
    ]
    const head = () => {
      this.font(7.5, 'bold', C.muted)
      for (const c of cols) d.text(c.h, PAGE.m + c.x, this.y, { align: c.align })
      d.setDrawColor(...C.grid)
      d.setLineWidth(0.3)
      d.line(PAGE.m, this.y + 1.5, PAGE.w - PAGE.m, this.y + 1.5)
      this.y += 5
    }
    head()
    ps.forEach((p, i) => {
      const noteLines = p.notes ? (d.splitTextToSize(`Notiz: ${p.notes}`, CONTENT_W - 8) as string[]) : []
      if (this.ensure(5.5 + noteLines.length * 3.6)) head()
      if (i % 2 === 0) {
        d.setFillColor(...C.soft)
        d.rect(PAGE.m - 1, this.y - 3.6, CONTENT_W + 2, 5 + noteLines.length * 3.6, 'F')
      }
      const cells = [p.nr, p.name, p.position ?? '–', p.tags.join(', ') || '', String(p.games), String(p.goals), p.perGame.toLocaleString('de-DE'), p.sevenM, String(p.twoMin), p.disq ? String(p.disq) : '']
      cells.forEach((v, ci) => {
        const c = cols[ci]!
        this.font(8.5, ci === 5 || ci === 1 ? 'bold' : 'normal', C.text)
        d.text(ci === 1 || ci === 3 ? this.fit(v, c.w - 1) : v, PAGE.m + c.x, this.y, { align: c.align })
      })
      this.y += 5
      if (noteLines.length) {
        this.font(7.5, 'italic', C.muted)
        d.text(noteLines, PAGE.m + 8, this.y - 1.2)
        this.y += noteLines.length * 3.6
      }
    })
    this.y += 4
  }

  private positions() {
    const ps = this.m.positions
    if (!ps.length || ps.every((p) => p.position === 'unbekannt')) return
    this.title('Tore nach Position')
    const d = this.doc
    const max = Math.max(...ps.map((p) => p.goals), 1)
    for (const p of ps) {
      this.ensure(6)
      this.font(8.5, 'normal', C.text)
      d.text(p.position === 'unbekannt' ? 'ohne Position' : `${p.label}`, PAGE.m, this.y)
      d.setFillColor(...C.opp)
      d.roundedRect(PAGE.m + 40, this.y - 2.6, Math.max(0.8, (p.goals / max) * (CONTENT_W - 60)), 3, 0.6, 0.6, 'F')
      this.font(8.5, 'bold', C.text)
      d.text(`${p.goals}`, PAGE.w - PAGE.m, this.y, { align: 'right' })
      this.y += 5.5
    }
  }

  // ---------- Bausteine ----------

  private gameLine(g: ReportGame) {
    const d = this.doc
    this.ensure(5)
    this.font(9, 'normal', C.muted)
    d.text(ReportPdf.date(g.date), PAGE.m, this.y)
    this.font(9, 'normal', C.text)
    d.text(this.fit(`${g.home} – ${g.guest}`, CONTENT_W - 50), PAGE.m + 24, this.y)
    this.font(9, 'bold', C.text)
    d.text(g.score ?? `${g.time} Uhr`, PAGE.w - PAGE.m, this.y, { align: 'right' })
    this.y += 5.2
  }

  /** Digitale Würfe: Gesamtbild + Tabelle, danach ein kleines Feld je Rückennummer (wie der Papierbogen) */
  private shotAnalysis() {
    if (!this.shots.length) return
    this.newPage()
    const d = this.doc
    const team = ShotStats.tally(this.shots)
    this.title('Würfe ausgewertet', `${team.shots} Würfe · ${team.goals} Tore${team.quote != null ? ` (${team.quote} %)` : ''}${team.open ? ` · ${team.open} offen` : ''} · aus euren Wurfbildern`, 0)
    this.shotLegend(this.shots)
    // links das Gesamtbild, rechts die Tabelle
    const courtW = 78
    const top = this.y
    const courtH = this.court(PAGE.m, top, courtW, this.shots)
    const rows = ShotStats.byPlayer(this.shots)
    const x0 = PAGE.m + courtW + 6
    const cols = [
      { h: 'Nr', x: 0, align: 'left' as const },
      { h: 'Name', x: 7, align: 'left' as const },
      { h: 'Würfe', x: 52, align: 'right' as const },
      { h: 'Tore', x: 62, align: 'right' as const },
      { h: 'Quote', x: 74, align: 'right' as const },
      { h: 'meist von', x: 77, align: 'left' as const },
    ]
    let y = top + 3
    this.font(7.5, 'bold', C.muted)
    for (const c of cols) d.text(c.h, x0 + c.x, y, { align: c.align })
    y += 4.5
    for (const r of rows.slice(0, 16)) {
      this.font(8, 'normal', C.text)
      d.text(r.nr, x0, y)
      d.text(this.fit(this.roster.get(r.nr) ?? '–', 43), x0 + 7, y)
      d.text(String(r.shots), x0 + 52, y, { align: 'right' })
      this.font(8, 'bold', C.text)
      d.text(String(r.goals), x0 + 62, y, { align: 'right' })
      this.font(8, 'normal', C.text)
      d.text(r.quote != null ? `${r.quote} %` : '–', x0 + 74, y, { align: 'right' })
      d.text(this.fit(r.mainZone ? SHOT_ZONES[r.mainZone] : '–', PAGE.w - PAGE.m - x0 - 77), x0 + 77, y)
      y += 4.4
    }
    this.y = Math.max(top + courtH, y) + 6

    // kleines Feld je Rückennummer
    const per = 3
    const gap = 5
    const w = (CONTENT_W - gap * (per - 1)) / per
    const h = (w / COURT_SVG.viewBox.w) * COURT_SVG.viewBox.h + 7
    rows.forEach((r, i) => {
      const col = i % per
      if (col === 0) this.ensure(h + 2)
      const x = PAGE.m + col * (w + gap)
      this.font(8.5, 'bold', C.text)
      d.text(this.fit(`#${r.nr} ${this.roster.get(r.nr) ?? ''}`, w - 18), x, this.y + 3)
      this.font(8, 'normal', C.muted)
      d.text(`${r.goals}/${r.shots}`, x + w, this.y + 3, { align: 'right' })
      this.court(x, this.y + 4.5, w, this.shots.filter((s) => s.nr === r.nr))
      if (col === per - 1 || i === rows.length - 1) this.y += h + 2
    })
  }

  /** Je Wurfbild eine Seite, Foto so groß wie möglich */
  private shotCharts() {
    const d = this.doc
    for (const img of this.images) {
      this.newPage()
      this.title('Wurfbild', `${ReportPdf.date(img.date)} · ${img.title}`, 0)
      let top = this.y
      if (img.notes) {
        this.font(9, 'normal', C.text)
        const lines = d.splitTextToSize(img.notes, CONTENT_W) as string[]
        d.text(lines.slice(0, 4), PAGE.m, top + 1)
        top += Math.min(lines.length, 4) * 4.2 + 2
      }
      const box = { width: CONTENT_W, height: PAGE.h - 16 - top }
      const size = ImageFit.contain({ width: img.width, height: img.height }, box, true)
      d.addImage(img.dataUrl, 'JPEG', PAGE.m + (CONTENT_W - size.width) / 2, top, size.width, size.height, undefined, 'FAST')
    }
  }

  static fileName(m: OpponentReportModel) {
    return OpponentReport.fileName(m)
  }
}
