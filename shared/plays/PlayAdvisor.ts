// Schlägt für eine angetippte Figur passende Aktionen samt Zielposition vor – abhängig von Ball, Abwehrlücken und Mitspielern.
import { PlayFormations } from './PlayFormations'
import { PlayReader } from './PlayReader'
import { PlaySteps } from './PlaySteps'
import type { Attacker, CourtPoint, Defense, PieceId, PlayAction, PlayStep } from './types'

export class PlayAdvisor {
  /** Kreuzen im Bogen hinter dem Mitspieler herum */
  private static readonly BEHIND: CourtPoint = [0, 0.9]

  constructor(
    private readonly step: PlayStep,
    private readonly defense: Defense,
  ) {}

  actions(id: PieceId): PlayAction[] {
    if (!PlayFormations.isAttacker(id) || this.step.b === 'tor') return []
    const me = this.step.p[id]!
    const holder = PlayFormations.isAttacker(this.step.b) ? this.step.b : null
    const list: PlayAction[] = []
    const run = (key: string, label: string, pos: CourtPoint | null, ball?: Attacker, bend?: CourtPoint) => {
      if (pos && PlayReader.distance(me, pos) >= PlayReader.MIN) list.push({ key, label, pos: PlaySteps.clamp(pos), ...(ball ? { ball } : {}), ...(bend ? { bend } : {}) })
    }
    const circle = PlayReader.atCircle(me)

    if (holder === id) {
      list.push({ key: 'shot', label: 'Wurf', ball: 'tor' })
      if (!circle) run('push', 'Stoßen', this.gapFor(id, 8.9))
      if (Math.abs(me[0]) < 7.5) {
        run('left', 'Nach links', this.side(me, -1))
        run('right', 'Nach rechts', this.side(me, 1))
      }
    } else {
      list.push({ key: 'pass', label: 'Pass', ball: id })
      if (holder && !circle) run('cross', `Kreuzen mit ${holder}`, this.behind(me, holder), id, PlayAdvisor.BEHIND)
      const partner = this.partner(id, holder)
      if (partner) {
        const q = this.step.p[partner]!
        const dir = Math.sign(q[0] - me[0])
        list.push({ key: 'switch', label: `Hinter ${partner} kreuzen`, pos: PlaySteps.clamp([q[0] + dir * 3.3, q[1] + 1.3]), bend: PlayAdvisor.BEHIND, also: { [partner]: [me[0], me[1]] } })
      }
      if (circle) {
        const d = this.blockTarget(holder)
        // innen = zur Feldmitte hin, außen = zur Seitenlinie hin
        const out = d && d[0] < 0 ? -1 : 1
        if (d) {
          run('screen-in', 'Sperre innen', this.beside(d, -out))
          run('screen-out', 'Sperre außen', this.beside(d, out))
        }
        run('release', 'Absetzen', this.gapFor(id, 7.6, true))
      } else {
        run('circle', id === 'LA' || id === 'RA' ? 'Einlaufen' : 'An den Kreis', this.gapFor(id, 7.6, true))
        if (PlayReader.atWing(me)) run('high', 'Hoch kommen', this.high(me), undefined, [Math.sign(me[0]) * 1.8, 1])
        else run('push', 'Anlaufen', this.gapFor(id, 9.4))
        if (id !== 'LA' && id !== 'RA' && me[1] < 12.5) run('windup', 'Anlauf holen', [me[0] * 0.8, me[1] + 2.7])
      }
    }
    run('home', 'Zurück', PlayFormations.home(id, this.defense))
    return list
  }

  /** Lücken in der letzten Abwehrreihe, von links nach rechts */
  gaps(): { x: number; width: number }[] {
    const line = PlayReader.defenders(this.step)
      .filter((d) => PlayReader.toGoal(d) < 8)
      .sort((a, b) => a[0] - b[0])
    if (line.length < 2) return [-4, 0, 4].map((x) => ({ x, width: 4 }))
    return line.slice(1).map((d, i) => ({ x: (d[0] + line[i]![0]) / 2, width: PlayReader.distance(d, line[i]!) }))
  }

  /** nächste freie Lücke (wide: die breiteste in der Nähe) im Abstand r zum Tor */
  private gapFor(id: Attacker, r: number, wide = false): CourtPoint | null {
    const me = this.step.p[id]!
    const others = Object.entries(this.step.p).flatMap(([k, q]) => (k !== id && k !== 'TW' ? [{ q, own: PlayFormations.isAttacker(k) }] : []))
    const spots = this.gaps()
      .map((g) => ({ pos: PlayAdvisor.onArc(g.x, r), width: g.width }))
      .filter((s) => !wide || PlayReader.atCircle(s.pos))
      .filter((s) => others.every((o) => PlayReader.distance(o.q, s.pos) > (o.own ? 1.6 : 1.1)) && PlayReader.distance(me, s.pos) >= PlayReader.MIN)
      .sort((a, b) => PlayReader.distance(me, a.pos) - (wide ? 2 * a.width : 0) - (PlayReader.distance(me, b.pos) - (wide ? 2 * b.width : 0)))
    return spots[0]?.pos ?? null
  }

  /** hinter dem Ballführenden vorbei auf die andere Seite */
  private behind(me: CourtPoint, holder: Attacker): CourtPoint | null {
    const h = this.step.p[holder]!
    const dir = Math.sign(h[0] - me[0])
    return dir && PlayReader.toGoal(h) > 7 ? [h[0] + dir * 2.4, h[1] + 1.3] : null
  }

  /** Rückraum-Nachbar für eine Kreuzung ohne Ball (der Ball ist bei einem Dritten) */
  private partner(id: Attacker, holder: Attacker | null): Attacker | null {
    const backs: Attacker[] = ['RL', 'RM', 'RR']
    if (!holder || !backs.includes(id)) return null
    const me = this.step.p[id]!
    const near = backs.filter((b) => b !== id && b !== holder && PlayReader.toGoal(this.step.p[b]!) > 8.3 && Math.abs(this.step.p[b]![0] - me[0]) > 0.5)
    return near.find((b) => PlayReader.distance(me, this.step.p[b]!) < 7) ?? null
  }

  /** Außen kommt hoch: hinter die eigene Rückraumseite */
  private high(me: CourtPoint): CourtPoint {
    const backs = (['RL', 'RM', 'RR'] as const).map((b) => this.step.p[b]!)
    const deep = Math.max(11.8, ...backs.filter((b) => Math.abs(b[0] - Math.sign(me[0]) * 3.5) < 3.6).map((b) => b[1]))
    return [Math.sign(me[0]) * 3.5, deep + 2.2]
  }

  private side(me: CourtPoint, dir: 1 | -1): CourtPoint {
    return [me[0] + dir * 3, Math.max(me[1] - 0.8, 9.2)]
  }

  /** Abwehrspieler der letzten Reihe, der dem Ball am nächsten steht */
  private blockTarget(holder: Attacker | null): CourtPoint | null {
    const from: CourtPoint = holder ? this.step.p[holder]! : [0, 11]
    const line = PlayReader.defenders(this.step).filter((d) => PlayReader.toGoal(d) < 8 && Math.abs(d[0]) < 6)
    return line.sort((a, b) => PlayReader.distance(a, from) - PlayReader.distance(b, from))[0] ?? null
  }

  private beside(d: CourtPoint, dir: number): CourtPoint {
    return PlayAdvisor.onArc(d[0] + dir * 1.6, Math.max(7, PlayReader.toGoal(d) + 0.4))
  }

  /** Punkt mit Abstand r zum Tor bei gegebenem x */
  static onArc(x: number, r: number): CourtPoint {
    const dx = Math.max(0, Math.abs(x) - 1.5)
    return PlaySteps.clamp([x, Math.sqrt(Math.max(0, r * r - dx * dx))])
  }
}
