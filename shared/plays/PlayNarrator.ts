// Ansagen und Namen von Spielzügen automatisch formulieren; eigene Texte des Trainers haben Vorrang.
import { PlayFormations } from './PlayFormations'
import { PlayReader } from './PlayReader'
import type { Attacker, Defense, PlayEvent, PlayStep } from './types'

type RunEvent = Extract<PlayEvent, { who: Attacker }>

export class PlayNarrator {
  private static readonly RUNS: Record<RunEvent['type'], [one: string, many: string]> = {
    push: ['stößt', 'stoßen'],
    break: ['bricht durch', 'brechen durch'],
    high: ['kommt hoch', 'kommen hoch'],
    circle: ['läuft ein', 'laufen ein'],
    screen: ['sperrt', 'sperren'],
    release: ['setzt sich ab', 'setzen sich ab'],
    approach: ['läuft an', 'laufen an'],
    windup: ['holt Anlauf', 'holen Anlauf'],
    drop: ['löst sich nach hinten', 'lösen sich nach hinten'],
    left: ['läuft nach links', 'laufen nach links'],
    right: ['läuft nach rechts', 'laufen nach rechts'],
  }
  private static readonly ZONES = { aussen: 'von außen', kreis: 'vom Kreis', rueckraum: 'aus dem Rückraum' }

  /** Ansage zu einem Schritt: eigener Text oder automatisch */
  static step(steps: PlayStep[], at: number) {
    return steps[at]!.n.trim() || PlayNarrator.auto(steps, at)
  }

  static auto(steps: PlayStep[], at: number): string {
    const cur = steps[at]!
    if (!at) {
      const km = cur.p.KM
      const screen = km && PlayReader.atCircle(km) && PlayReader.defenders(cur).some((d) => PlayReader.distance(d, km) < PlayReader.SCREEN)
      return [PlayFormations.isAttacker(cur.b) ? `${cur.b} hat den Ball` : 'Startaufstellung', ...(screen ? ['KM sperrt'] : [])].join(', ')
    }
    const parts: string[] = []
    const runs = new Map<string, Attacker[]>()
    for (const e of PlayReader.events(steps[at - 1]!, cur)) {
      if (e.type === 'cross') parts.push(`${e.to} kreuzt hinter ${e.from} und bekommt den Ball`)
      else if (e.type === 'switch') parts.push(`${e.to} kreuzt ohne Ball hinter ${e.from}`)
      else if (e.type === 'pass') parts.push(...PlayNarrator.flush(runs), `Pass auf ${e.to}`)
      else if (e.type === 'shot') parts.push(...PlayNarrator.flush(runs), e.by ? `Wurf ${e.by} ${PlayNarrator.ZONES[e.zone]}` : 'Wurf')
      else if (e.ball && (e.type === 'left' || e.type === 'right')) parts.push(`${e.who} zieht mit Ball nach ${e.type === 'left' ? 'links' : 'rechts'}`)
      else runs.set(e.type, [...(runs.get(e.type) ?? []), e.who])
    }
    parts.push(...PlayNarrator.flush(runs))
    return parts.join(', ')
  }

  /** Name des Spielzugs: eigener Name oder automatisch aus den auffälligsten Aktionen */
  static title(play: { name: string | null; defense: Defense; steps: PlayStep[] }) {
    return play.name?.trim() || PlayNarrator.name(play.steps, play.defense)
  }

  static name(steps: PlayStep[], defense: Defense): string {
    const marks: string[] = []
    const crosses: { from: Attacker; to: Attacker }[] = []
    let shot: Attacker | null = null
    const jugo = PlayNarrator.isJugo(steps)
    for (let i = 1; i < steps.length; i++) {
      for (const e of PlayReader.events(steps[i - 1]!, steps[i]!)) {
        if (e.type === 'switch') marks.push(jugo ? 'Jugo' : `Kreuzung ${e.from}/${e.to}`)
        if (e.type === 'cross') crosses.push(e)
        if (e.type === 'cross') marks.push(`Kreuzung ${e.from}/${e.to}`)
        if (e.type === 'high') marks.push(`Hoher Einläufer ${e.who}`)
        // wer schon hoch kam, läuft nicht noch einmal extra ein
        if (e.type === 'circle' && !marks.includes(`Hoher Einläufer ${e.who}`)) marks.push(e.who === 'LA' || e.who === 'RA' ? `Einläufer ${e.who}` : `Übergang ${e.who}`)
        if (e.type === 'screen') marks.push(`Sperre ${e.who}`)
        if (e.type === 'release') marks.push(`Absetzen ${e.who}`)
        if (e.type === 'shot') shot = e.by
      }
    }
    const [one, two] = crosses
    if (one && two && one.to === two.from) marks.splice(0, marks.length, `Doppelkreuzung ${one.from}/${one.to}/${two.to}`, ...marks.filter((m) => !m.startsWith('Kreuzung')))
    // Kreuzung und Einläufer prägen einen Spielzug mehr als die Arbeit am Kreis
    const minor = (m: string) => Number(/^(Sperre|Absetzen)/.test(m))
    const unique = [...new Set(marks)].sort((a, b) => minor(a) - minor(b))
    const base = unique.slice(0, 2).join(' + ') || (defense === 'ohne' ? 'Spielzug' : `Spielzug gegen ${defense}`)
    return shot ? `${base}, Wurf ${shot}` : base
  }

  /**
   * Jugo: A spielt auf die andere Seite zu C, währenddessen oder danach kreuzt B ohne Ball hinter A,
   * und C spielt auf B zurück (oder überraschend auf A). Auch Leerkreuz oder leeres Kreuzen genannt.
   */
  static isJugo(steps: PlayStep[]): boolean {
    const balls = steps.map((s) => s.b).filter((b, i, all) => i === 0 || b !== all[i - 1])
    const pairs = steps.slice(1).flatMap((s, i) => PlayReader.events(steps[i]!, s)).filter((e) => e.type === 'switch')
    // kommt der Außen hoch, ist es ein hoher Einläufer und kein Jugo
    return pairs.some((e) => e.to !== 'LA' && e.to !== 'RA' && balls.some((b, i) => b === e.from && PlayFormations.isAttacker(balls[i + 1]) && balls[i + 1] !== e.to && (balls[i + 2] === e.to || balls[i + 2] === e.from)))
  }

  private static flush(runs: Map<string, Attacker[]>) {
    const out = [...runs].map(([type, who]) => {
      const names = who.length > 1 ? `${who.slice(0, -1).join(', ')} und ${who.at(-1)}` : who[0]
      return `${names} ${PlayNarrator.RUNS[type as RunEvent['type']][who.length > 1 ? 1 : 0]}`
    })
    runs.clear()
    return out
  }
}
