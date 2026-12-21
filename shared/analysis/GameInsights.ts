import type { Side } from '../h4a/types'
import { otherSide } from '../h4a/util'
import { SEGMENT_LABELS, minute, pct } from './format'
import type { GameAnalysis, Insight } from './types'

/** Automatische Bewertung eines Spiels aus Sicht einer Mannschaft, in Stichpunkten. */
export class GameInsights {
  constructor(
    private readonly a: GameAnalysis,
    private readonly side: Side,
  ) {}

  static for(a: GameAnalysis, side: Side) {
    return new GameInsights(a, side).list()
  }

  list(): Insight[] {
    return [this.halves(), this.sevenM(), this.firstGoal(), ...this.runs(), this.drought(), this.penalties(), this.powerplay(), this.shorthanded(), this.weakestPhase(), this.scorers(), ...this.timeouts()].filter(
      (i): i is Insight => !!i,
    )
  }

  private get own() {
    return this.a[this.side]
  }
  private get opp() {
    return this.a[otherSide(this.side)]
  }

  private halves(): Insight | null {
    if (this.own.halftime == null || this.opp.halftime == null) return null
    const h1 = this.own.halftime - this.opp.halftime
    const h2 = this.own.goals - this.opp.goals - h1
    if (h1 === h2) return null
    const f = (n: number) => `${n >= 0 ? '+' : ''}${n}`
    return { tone: h2 > h1 ? 'good' : 'bad', text: `1. Halbzeit ${f(h1)}, 2. Halbzeit ${f(h2)}` }
  }

  private sevenM(): Insight | null {
    const { sevenMGoals: g, sevenMAttempts: n } = this.own
    if (!n) return null
    const q = pct(g, n)!
    return { tone: q >= 75 ? 'good' : q < 60 ? 'bad' : 'neutral', text: `7m: ${g}/${n} verwandelt (${q} %)` }
  }

  private runs(): Insight[] {
    const out: Insight[] = []
    const r = (x: { goals: number; from: number; to: number }) => `${x.goals} Tore in Folge (${minute(x.from)}–${minute(x.to)})`
    if (this.own.bestRun && this.own.bestRun.goals >= 4) out.push({ tone: 'good', text: `Bester Lauf: ${r(this.own.bestRun)}` })
    if (this.opp.bestRun && this.opp.bestRun.goals >= 4) out.push({ tone: 'bad', text: `Gegner-Lauf: ${r(this.opp.bestRun)}` })
    return out
  }

  private firstGoal(): Insight | null {
    if (!this.a.firstGoal) return null
    return this.a.firstGoal === this.side ? { tone: 'neutral', text: 'Erstes Tor des Spiels geworfen' } : null
  }

  /** Torflaute ab 8 Minuten erwähnen */
  private drought(): Insight | null {
    const d = this.own.longestDrought
    if (!d || d.seconds < 480) return null
    return { tone: 'bad', text: `Längste Torflaute: ${Math.round(d.seconds / 60)} Minuten (${minute(d.from)}–${minute(d.to)})` }
  }

  private penalties(): Insight | null {
    const o = this.own.twoMin
    const g = this.opp.twoMin
    if (!o && !g) return null
    return { tone: o > g + 1 ? 'bad' : o + 1 < g ? 'good' : 'neutral', text: `Zeitstrafen: ${o} eigene, ${g} gegnerische` }
  }

  private powerplay(): Insight | null {
    const { goalsPowerplay: f, concededPowerplay: a } = this.own
    return f + a ? { tone: f >= a ? 'good' : 'bad', text: `In Überzahl: ${f}:${a} Tore` } : null
  }

  private shorthanded(): Insight | null {
    const { goalsShorthanded: f, concededShorthanded: a } = this.own
    return f + a ? { tone: f >= a ? 'good' : 'bad', text: `In Unterzahl: ${f}:${a} Tore` } : null
  }

  private weakestPhase(): Insight | null {
    if (!this.a.hasEvents) return null
    const diffs = this.own.segments.map((v, i) => v - (this.opp.segments[i] ?? 0))
    const worst = Math.min(...diffs)
    return worst <= -3 ? { tone: 'bad', text: `Schwächste Phase: ${SEGMENT_LABELS[diffs.indexOf(worst)]} (${worst})` } : null
  }

  private scorers(): Insight | null {
    const n = this.own.players.filter((p) => p.goals > 0).length
    return n ? { tone: 'neutral', text: `${n} verschiedene Torschützen` } : null
  }

  private timeouts(): Insight[] {
    return this.a.timeoutEffects
      .filter((t) => t.side === this.side)
      .map((t) => {
        const d = t.after[0] - t.after[1]
        return { tone: d > 0 ? 'good' : d < 0 ? 'bad' : 'neutral', text: `Auszeit ${minute(t.t)}: danach 5 Min. ${t.after[0]}:${t.after[1]}` } as Insight
      })
  }
}
