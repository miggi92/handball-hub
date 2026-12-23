export type Gender = 'm' | 'w'
/** Altersklassen, die fürs Festspielen zählen (Aktive, A- und B-Jugend) */
export type FestspielenCategory = 'M' | 'mA' | 'mB' | 'F' | 'wA' | 'wB'

/**
 * Klasse einer Liga aus dem h4a-Kürzel. Der Anfang sagt, wer spielt:
 * "M-BOL-NF" = Männer, "F-BOL-NF" = Frauen, "mB-BL-NF" / "wA-BOL-NF" = männliche/weibliche Jugend.
 */
export class LeagueClass {
  /** Männer/männlich, Frauen/weiblich oder null (gemischt bzw. nicht erkennbar) */
  static gender(short: string, name = ''): Gender | null {
    const m = /^\s*([mfw])(?:j?[a-g])?(?![\p{L}])/iu.exec(short)
    if (m) return m[1]!.toLowerCase() === 'm' ? 'm' : 'w'
    if (/^\s*(männ|herren|m[A-G]-)/i.test(name)) return 'm'
    if (/^\s*(frauen|damen|weibl|w[A-G]-)/i.test(name)) return 'w'
    return null
  }

  /** Altersklasse fürs Festspielen; null = zählt nicht (C-Jugend und jünger, Ü32 "M32-1-NF", gemischt …) */
  static category(short: string): FestspielenCategory | null {
    const m = /^\s*([mfw])(?:j?([a-g]))?(?![\p{L}\d])/iu.exec(short)
    if (!m) return null
    const male = m[1]!.toLowerCase() === 'm'
    const age = m[2]?.toUpperCase()
    if (!age) return male ? 'M' : 'F'
    if (age !== 'A' && age !== 'B') return null
    return `${male ? 'm' : 'w'}${age}`
  }

  /** Liga der Aktiven (Männer/Frauen), keine Jugend */
  static isSenior(short: string) {
    const c = this.category(short)
    return c === 'M' || c === 'F'
  }
}
