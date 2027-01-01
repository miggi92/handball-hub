// Liest aus zwei aufeinanderfolgenden Schritten, was handballerisch passiert (Grundlage für Ansage und Name).
import { ShotGeometry } from '../shotcharts/ShotGeometry'
import { PlayFormations } from './PlayFormations'
import { PlaySteps } from './PlaySteps'
import type { Attacker, CourtPoint, PlayEvent, PlayStep } from './types'

export class PlayReader {
  /** ab dieser Strecke zählt eine Bewegung als Lauf */
  static readonly MIN = 0.6
  /** so nah am Abwehrspieler gilt ein Kreisspieler als Sperre */
  static readonly SCREEN = 1.95

  static distance(a: CourtPoint, b: CourtPoint) {
    return Math.hypot(a[0] - b[0], a[1] - b[1])
  }

  static toGoal([x, y]: CourtPoint) {
    return ShotGeometry.distance({ x, y })
  }

  /** Platz am Kreis (nicht auf Außen) */
  static atCircle(q: CourtPoint) {
    return PlayReader.toGoal(q) < 8.3 && Math.abs(q[0]) < 6
  }

  /** Platz auf Außen in der Ecke */
  static atWing(q: CourtPoint) {
    return Math.abs(q[0]) >= 6 && q[1] < 6
  }

  static defenders(s: PlayStep): CourtPoint[] {
    return Object.entries(s.p).flatMap(([id, q]) => (id.startsWith('D') ? [q] : []))
  }

  static events(prev: PlayStep, cur: PlayStep): PlayEvent[] {
    const out: PlayEvent[] = []
    const holder = PlayFormations.isAttacker(prev.b) ? prev.b : null
    const passed = !PlaySteps.same(prev.b, cur.b)
    const receiver = passed && PlayFormations.isAttacker(cur.b) ? cur.b : null
    const crossing = !!holder && !!receiver && PlayReader.crosses(prev, cur, holder, receiver)
    if (crossing) out.push({ type: 'cross', from: holder, to: receiver })

    const swap = crossing ? null : PlayReader.switched(prev, cur)
    if (swap) out.push({ type: 'switch', ...swap })

    const done = new Set<Attacker>([...(crossing ? [holder, receiver] : []), ...(swap ? [swap.from, swap.to] : [])])
    const order = [...PlayFormations.ATTACKERS].sort((a, b) => Number(b === holder) - Number(a === holder))
    for (const who of order) {
      const a = prev.p[who]
      const b = cur.p[who]
      if (!a || !b || PlayReader.distance(a, b) < PlayReader.MIN || done.has(who)) continue
      out.push({ type: PlayReader.run(cur, who, a, b, who === holder), who, ball: who === holder })
    }
    if (receiver && !crossing) out.push({ type: 'pass', to: receiver })
    if (passed && cur.b === 'tor') out.push({ type: 'shot', by: holder, zone: PlayReader.zone(holder ? cur.p[holder]! : null) })
    return out
  }

  private static run(cur: PlayStep, who: Attacker, a: CourtPoint, b: CourtPoint, ball: boolean): Exclude<PlayEvent['type'], 'cross' | 'switch' | 'pass' | 'shot'> {
    const closer = PlayReader.toGoal(a) - PlayReader.toGoal(b)
    if (!ball && (who === 'LA' || who === 'RA') && PlayReader.atWing(a) && b[1] >= 9) return 'high'
    if (PlayReader.atCircle(b)) {
      if (ball) return 'break'
      if (!PlayReader.atCircle(a)) return 'circle'
      return PlayReader.defenders(cur).some((d) => PlayReader.distance(d, b) < PlayReader.SCREEN) ? 'screen' : 'release'
    }
    if (closer > 0.9 && Math.abs(b[0] - a[0]) < 1.5 * closer) return ball ? 'push' : 'approach'
    if (closer < -0.9 && PlayReader.atCircle(a)) return 'drop'
    if (closer < -0.9 && Math.abs(b[0] - a[0]) < -1.5 * closer) return 'windup'
    return b[0] < a[0] ? 'left' : 'right'
  }

  /** Kreuzung: Passgeber und Empfänger tauschen die Seite, der Empfänger läuft hinten herum */
  private static crosses(prev: PlayStep, cur: PlayStep, from: Attacker, to: Attacker) {
    const before = prev.p[to]![0] - prev.p[from]![0]
    const after = cur.p[to]![0] - cur.p[from]![0]
    return Math.abs(before) > 0.2 && Math.abs(after) > 0.5 && before * after < 0 && cur.p[to]![1] > cur.p[from]![1] - 0.3
  }

  /** Zwei Spieler (nicht KM) tauschen ohne Ball zwischen ihnen die Seite; der hintere Laufweg ist der Kreuzende */
  private static switched(prev: PlayStep, cur: PlayStep): { from: Attacker; to: Attacker } | null {
    const ids = PlayFormations.ATTACKERS.filter((a) => a !== 'KM' && PlayReader.distance(prev.p[a]!, cur.p[a]!) >= PlayReader.MIN)
    for (const a of ids) {
      for (const b of ids) {
        if (a >= b) continue
        const before = prev.p[b]![0] - prev.p[a]![0]
        const after = cur.p[b]![0] - cur.p[a]![0]
        if (before * after >= 0 || Math.abs(before) < 0.2 || Math.abs(after) < 1.5) continue
        if (PlayReader.atCircle(cur.p[a]!) || PlayReader.atCircle(cur.p[b]!)) continue
        const back = (id: Attacker) => prev.p[id]![1] + cur.p[id]![1]
        return back(a) > back(b) ? { from: b, to: a } : { from: a, to: b }
      }
    }
    return null
  }

  private static zone(q: CourtPoint | null) {
    if (!q) return 'rueckraum'
    if (PlayReader.atWing(q)) return 'aussen'
    return PlayReader.toGoal(q) < 8.3 ? 'kreis' : 'rueckraum'
  }
}
