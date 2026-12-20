// Spieluhr für die Live-Erfassung: läuft, pausiert, lässt sich stellen. Der Zustand ist ein schlichtes Objekt,
// damit er im Browser gespeichert werden kann (App neu geöffnet -> Uhr läuft richtig weiter).

export interface ClockState {
  /** Sekunden, die bis zum letzten Stopp gelaufen sind */
  base: number
  /** Startzeitpunkt (ms seit 1970), wenn die Uhr läuft */
  startedAt: number | null
}

export class LiveClock {
  static readonly HALF = 30 * 60

  constructor(
    private state: ClockState = { base: 0, startedAt: null },
    private readonly now: () => number = () => Date.now(),
  ) {}

  get running() {
    return this.state.startedAt != null
  }

  /** aktuelle Spielzeit in Sekunden */
  get seconds() {
    const run = this.state.startedAt != null ? (this.now() - this.state.startedAt) / 1000 : 0
    return Math.max(0, Math.floor(this.state.base + run))
  }

  start() {
    if (!this.running) this.state = { ...this.state, startedAt: this.now() }
    return this
  }

  stop() {
    if (this.running) this.state = { base: this.seconds, startedAt: null }
    return this
  }

  toggle() {
    return this.running ? this.stop() : this.start()
  }

  /** Uhr stellen (z. B. auf die Zeit des Livetickers oder 30:00 zur 2. Halbzeit); läuft weiter, falls sie lief */
  set(seconds: number) {
    this.state = { base: Math.max(0, Math.floor(seconds)), startedAt: this.running ? this.now() : null }
    return this
  }

  toJSON(): ClockState {
    return { ...this.state }
  }

  /** mm:ss */
  static format(seconds: number) {
    const s = Math.max(0, Math.floor(seconds))
    return `${String(Math.floor(s / 60)).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`
  }

  /** Spielminute wie im Spielbericht, z. B. 12' */
  static minute(seconds: number) {
    return `${Math.floor(Math.max(0, seconds) / 60) + 1}'`
  }
}
