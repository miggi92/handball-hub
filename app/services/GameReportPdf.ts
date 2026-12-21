// Zeichnet ein gespieltes Spiel (GameReportModel) als A4-PDF – Inhalte wie auf der Spielseite.
import { C, CONTENT_W, PAGE, ReportPdf, type RGB } from './ReportPdf'
import { GameReport, SHOT_ZONES, type GameReportModel, type GameReportTeam, type LiveReportModel, type LiveSideReport, type AiSummary } from '#shared'

/** Farbe heller mischen (für Flächen hinter Linien) */
const tint = (c: RGB, k = 0.75): RGB => c.map((v) => Math.round(v + (255 - v) * k)) as RGB

export class GameReportPdf extends ReportPdf {
  constructor(
    private readonly m: GameReportModel,
    /** Auswertung der Live-Erfassung (falls zu diesem Spiel Würfe getippt wurden) */
    private readonly live: LiveReportModel | null = null,
    /** KI-Zusammenfassung (falls erstellt) */
    private readonly summary: AiSummary | null = null,
  ) {
    super()
  }

  protected draw() {
    this.cover()
    this.result()
    if (this.summary) this.aiSummary(this.summary, 'KI-Zusammenfassung')
    this.insights()
    this.flow()
    this.comparison()
    this.phases()
    for (const t of this.m.teams) this.team(t)
    this.liveCapture()
    this.notes()
  }

  // ---------- Abschnitte ----------

  private cover() {
    const m = this.m
    const line = [m.league, `${ReportPdf.date(m.date, true)}, ${m.time} Uhr`].filter(Boolean).join('  ·  ')
    this.header('Spielbericht', m.created, `${m.home} – ${m.guest}`, line)
  }

  /** Ergebnis-Kasten wie oben auf der Spielseite */
  private result() {
    const m = this.m
    const d = this.doc
    const h = 26
    d.setFillColor(...C.soft)
    d.roundedRect(PAGE.m, this.y, CONTENT_W, h, 2, 2, 'F')
    const mid = PAGE.w / 2
    const sideW = CONTENT_W / 2 - 24
    for (const [team, x, align] of [[m.home, PAGE.m + 4, 'left'], [m.guest, PAGE.w - PAGE.m - 4, 'right']] as const) {
      const own = m.involved && team === m.own
      this.font(10.5, 'bold', own ? C.own : C.text)
      const lines = (d.splitTextToSize(team, sideW) as string[]).slice(0, 2)
      d.text(lines, x, this.y + (lines.length > 1 ? 10 : 12.5), { align })
    }
    this.font(24, 'bold', C.navy)
    d.text(m.score ?? '–:–', mid, this.y + 13, { align: 'center' })
    this.font(8, 'normal', C.muted)
    const sub = [m.halftime && `Halbzeit ${m.halftime}`, m.spectators && `${m.spectators} Zuschauer`].filter(Boolean).join(' · ')
    if (sub) d.text(sub, mid, this.y + 19, { align: 'center' })
    d.text(this.fit(m.venue, CONTENT_W - 8), mid, this.y + 23.5, { align: 'center' })
    this.y += h + 7
    if (!m.hasReport) {
      this.font(9.5, 'italic', C.muted)
      d.text('Für dieses Spiel liegt bei handball4all (noch) kein Spielbericht vor.', PAGE.m, this.y)
      this.y += 8
    }
  }

  private insights() {
    if (!this.m.insights.length) return
    this.title(this.m.involved ? 'Bewertung' : `Bewertung aus Sicht ${this.m.own}`)
    const color = { good: C.good, bad: C.bad, neutral: C.muted }
    this.bullets(this.m.insights.map((i) => ({ text: i.text, color: color[i.tone] })))
  }

  /** Tordifferenz über die Spielzeit als Treppenlinie; Fläche über 0 = eigene Führung */
  private flow() {
    const pts = this.m.flow
    if (!pts.length) return
    const h = 50
    this.title('Spielverlauf', `${this.m.leadChanges} Führungswechsel · ${this.m.ties}× Gleichstand`, h + 12)
    this.legend(`Führung ${this.m.own}`, `Führung ${this.m.opp}`)
    const d = this.doc
    const x0 = PAGE.m + 8
    const x1 = PAGE.w - PAGE.m
    const top = this.y
    const bottom = top + h
    const end = Math.max(3600, ...pts.map((p) => p.t))
    const maxAbs = Math.max(3, ...pts.map((p) => Math.abs(p.diff)))
    const x = (t: number) => x0 + (t / end) * (x1 - x0)
    const y = (v: number) => top + ((maxAbs - v) / (2 * maxAbs)) * h
    const step = maxAbs > 8 ? 5 : maxAbs > 4 ? 2 : 1
    d.setLineWidth(0.2)
    for (let v = -Math.floor(maxAbs / step) * step; v <= maxAbs; v += step) {
      d.setDrawColor(...C.grid)
      d.setLineWidth(v === 0 ? 0.45 : 0.2)
      d.line(x0, y(v), x1, y(v))
      this.font(7, 'normal', C.muted)
      d.text(v > 0 ? `+${v}` : String(v), x0 - 2, y(v) + 1, { align: 'right' })
    }
    for (const min of [0, 10, 20, 30, 40, 50, 60]) d.text(`${min}'`, x(min * 60), bottom + 4, { align: 'center' })
    // Flächen je Abschnitt bis zum nächsten Tor
    pts.forEach((p, i) => {
      const next = pts[i + 1]?.t ?? end
      if (!p.diff || next <= p.t) return
      d.setFillColor(...tint(p.diff > 0 ? C.own : C.opp))
      d.rect(x(p.t), Math.min(y(p.diff), y(0)), x(next) - x(p.t), Math.abs(y(p.diff) - y(0)), 'F')
    })
    // Halbzeit
    d.setDrawColor(...C.muted)
    d.setLineWidth(0.2)
    d.setLineDashPattern([0.8, 0.8], 0)
    d.line(x(1800), top, x(1800), bottom)
    // Auszeiten
    for (const to of this.m.timeouts) {
      d.setDrawColor(...(to.own ? C.own : C.opp))
      d.setLineWidth(0.35)
      d.line(x(to.t), top + 3, x(to.t), bottom)
      this.font(6, 'bold', C.text)
      d.text('TO', x(to.t), top + 2, { align: 'center' })
    }
    d.setLineDashPattern([], 0)
    // Treppenlinie
    d.setDrawColor(...C.text)
    d.setLineWidth(0.5)
    let px = x(0)
    let py = y(0)
    for (const p of pts.slice(1)) {
      d.line(px, py, x(p.t), py)
      d.line(x(p.t), py, x(p.t), y(p.diff))
      px = x(p.t)
      py = y(p.diff)
    }
    d.line(px, py, x(end), py)
    this.y = bottom + 10
  }

  private comparison() {
    const rows = this.m.compare
    if (!rows.length) return
    this.title('Vergleich', undefined, 6 + rows.length * 5.5)
    const d = this.doc
    const colOwn = PAGE.w - PAGE.m - 42
    const colOpp = PAGE.w - PAGE.m
    this.font(8.5, 'bold', C.own)
    d.text(this.fit(this.m.own, 40), colOwn, this.y, { align: 'right' })
    this.font(8.5, 'bold', C.opp)
    d.text(this.fit(this.m.opp, 40), colOpp, this.y, { align: 'right' })
    this.y += 5
    rows.forEach((r, i) => {
      if (i % 2 === 0) {
        d.setFillColor(...C.soft)
        d.rect(PAGE.m - 1, this.y - 3.6, CONTENT_W + 2, 5.5, 'F')
      }
      this.font(9, 'normal', C.muted)
      d.text(r.label, PAGE.m, this.y)
      this.font(9, 'bold', C.text)
      d.text(String(r.own), colOwn, this.y, { align: 'right' })
      this.font(9, 'normal', C.text)
      d.text(String(r.opp), colOpp, this.y, { align: 'right' })
      this.y += 5.5
    })
    this.y += 4
  }

  private phases() {
    const s = this.m.segments
    if (!s.own.length) return
    const h = 34
    this.title('Tore nach Spielphase', 'je 10 Minuten', h + 14)
    this.legend(this.m.own, this.m.opp)
    this.groupedBars('', s.labels, { own: s.own, opp: s.opp }, PAGE.m, CONTENT_W, h)
    this.y += h + 15
  }

  private team(t: GameReportTeam) {
    if (!t.players.length) return
    this.title(`Spieler:innen ${t.name}`, `${t.players.reduce((a, p) => a + p.goals, 0)} Tore`, 16)
    const d = this.doc
    const cols = [
      { h: 'Nr', x: 0, align: 'left' as const },
      { h: 'Name', x: 8, align: 'left' as const, w: 58 },
      { h: 'Pos.', x: 68, align: 'left' as const },
      { h: 'Info', x: 80, align: 'left' as const, w: 40 },
      { h: 'Tore', x: 132, align: 'right' as const },
      { h: '7m', x: 146, align: 'right' as const },
      { h: 'Gelb', x: 158, align: 'right' as const },
      { h: '2 Min', x: 171, align: 'right' as const },
      { h: 'Rot', x: CONTENT_W, align: 'right' as const },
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
    t.players.forEach((p, i) => {
      if (this.ensure(5)) head()
      if (i % 2 === 0) {
        d.setFillColor(...C.soft)
        d.rect(PAGE.m - 1, this.y - 3.6, CONTENT_W + 2, 5, 'F')
      }
      const cells = [p.nr, p.name, p.position ?? '–', p.tags.join(', '), String(p.goals), p.sevenM, p.warnings ? String(p.warnings) : '', p.twoMin ? String(p.twoMin) : '', p.disq ? String(p.disq) : '']
      cells.forEach((v, ci) => {
        const c = cols[ci]!
        this.font(8.5, ci === 1 || ci === 4 ? 'bold' : 'normal', C.text)
        d.text(c.w ? this.fit(v, c.w) : v, PAGE.m + c.x, this.y, { align: c.align })
      })
      this.y += 5
    })
    const extra = [
      t.positions.length && !t.positions.every((p) => p.position === 'unbekannt')
        ? `Tore nach Position: ${t.positions.map((p) => `${p.position === 'unbekannt' ? 'ohne Pos.' : p.position} ${p.goals}`).join(' · ')}`
        : null,
      t.officials.length ? `Offizielle: ${t.officials.join(' · ')}` : null,
    ].filter((l): l is string => !!l)
    this.y += 1.5
    for (const l of extra) {
      this.font(8, 'normal', C.muted)
      const lines = d.splitTextToSize(l, CONTENT_W) as string[]
      this.ensure(lines.length * 3.8)
      d.text(lines, PAGE.m, this.y)
      this.y += lines.length * 3.8 + 0.8
    }
    this.y += 5
  }

  // ---------- Live-Erfassung ----------

  private liveCapture() {
    const l = this.live
    if (!l?.hasShots) return
    this.newPage()
    this.title('Live-Erfassung', 'aus den während des Spiels getippten Würfen', 0)
    for (const r of [l.own, l.opp]) this.liveSide(r)
    this.liveTimeline(l)
    this.keepers(l)
  }

  /** Feld mit allen Würfen einer Mannschaft + Tabelle je Rückennummer */
  private liveSide(r: LiveSideReport) {
    const shots = r.shots
    if (!shots.length) return
    const d = this.doc
    const courtW = 70
    this.ensure(courtW + 14) // Feld ist etwa quadratisch
    this.font(10, 'bold', r.side === 'own' ? C.own : C.opp)
    d.text(r.name, PAGE.m, this.y)
    this.font(8, 'normal', C.muted)
    const t = r.tally
    const cov = r.coverage != null ? ` · erfasst ${t.goals} von ${r.actualGoals} Toren` : ''
    d.text(`${t.shots} Würfe · ${t.goals} Tore${t.quote != null ? ` (${t.quote} %)` : ''}${cov}`, PAGE.w - PAGE.m, this.y, { align: 'right' })
    this.y += 4
    this.shotLegend(shots)
    const top = this.y
    const h = this.court(PAGE.m, top, courtW, shots)
    const x0 = PAGE.m + courtW + 6
    const cols: [string, number, 'left' | 'right'][] = [['Nr', 0, 'left'], ['Name', 7, 'left'], ['Würfe', 60, 'right'], ['Tore', 70, 'right'], ['Quote', 83, 'right'], ['meist von', 87, 'left']]
    let y = top + 3
    this.font(7.5, 'bold', C.muted)
    for (const [hd, x, a] of cols) d.text(hd, x0 + x, y, { align: a })
    y += 4.5
    for (const p of r.players.slice(0, Math.floor((h - 6) / 4.2))) {
      this.font(8, 'normal', C.text)
      d.text(p.nr, x0, y)
      d.text(this.fit(p.name ?? '–', 51), x0 + 7, y)
      d.text(String(p.shots), x0 + 60, y, { align: 'right' })
      this.font(8, 'bold', C.text)
      d.text(String(p.goals), x0 + 70, y, { align: 'right' })
      this.font(8, 'normal', C.text)
      d.text(p.quote != null ? `${p.quote} %` : '–', x0 + 83, y, { align: 'right' })
      d.text(this.fit(p.mainZone ? SHOT_ZONES[p.mainZone] : '–', PAGE.w - PAGE.m - x0 - 87), x0 + 87, y)
      y += 4.2
    }
    this.y = Math.max(top + h, y) + 6
  }

  private liveTimeline(l: LiveReportModel) {
    const t = l.own.timeline.length ? l.own.timeline : l.opp.timeline
    if (!t.length) return
    const h = 30
    this.title('Erfasste Tore im Spielverlauf', 'je 10 Minuten', h + 14)
    this.legend(l.own.name, l.opp.name)
    const goals = (r: LiveSideReport) => (r.timeline.length ? r.timeline.map((s) => s.goals) : t.map(() => 0))
    this.groupedBars('', t.map((s) => s.label), { own: goals(l.own), opp: goals(l.opp) }, PAGE.m, CONTENT_W, h)
    this.y += h + 15
  }

  /** Torhüter:innen beider Mannschaften: Tabelle + Ecken-Raster je Mannschaft */
  private keepers(l: LiveReportModel) {
    const sides = [l.own, l.opp].filter((r) => r.keeperTotal.faced > 0)
    if (!sides.length) return
    const rows = sides.flatMap((r) => r.keepers.map((k) => ({ ...k, team: r.name, color: r.side === 'own' ? C.own : C.opp })))
    this.title('Torhüter:innen', 'Paraden = gehaltene Würfe aufs Tor', 12 + rows.length * 4.6 + 56) // Tabelle + Ecken-Raster zusammenhalten
    this.keeperTable(rows)
    this.keeperGrids(sides.map((r) => ({ label: `Tor ${r.name}`, color: r.side === 'own' ? C.own : C.opp, line: r.keeperTotal })))
  }

  private notes() {
    const { rating, notes } = this.m
    if (rating == null && !notes) return
    const d = this.doc
    this.title('Notizen des Trainers', undefined, 10)
    if (rating != null) {
      // Helvetica kennt keine Sterne -> selbst zeichnen
      for (let i = 0; i < 5; i++) {
        d.setFillColor(...(i < rating ? C.own : C.grid))
        this.star(PAGE.m + 2.2 + i * 5.5, this.y - 1.4, 2.1)
      }
      this.font(8.5, 'normal', C.muted)
      d.text(`${rating} von 5`, PAGE.m + 29, this.y)
      this.y += 6
    }
    if (notes) {
      this.font(9.5, 'normal', C.text)
      for (const line of d.splitTextToSize(notes, CONTENT_W) as string[]) {
        this.ensure(4.6)
        d.text(line, PAGE.m, this.y)
        this.y += 4.6
      }
    }
  }

  private star(cx: number, cy: number, r: number) {
    const pts = Array.from({ length: 10 }, (_, i) => {
      const a = -Math.PI / 2 + (i * Math.PI) / 5
      const rr = i % 2 ? r * 0.45 : r
      return [cx + rr * Math.cos(a), cy + rr * Math.sin(a)] as const
    })
    const rel = pts.slice(1).map((p, i) => [p[0] - pts[i]![0], p[1] - pts[i]![1]])
    this.doc.lines(rel, pts[0]![0], pts[0]![1], [1, 1], 'F', true)
  }

  static fileName(m: GameReportModel) {
    return GameReport.fileName(m)
  }
}
