// Erkennt eine neue App-Version: vergleicht die eigene Build-ID mit /_nuxt/builds/latest.json.
// Die Datei wird von Vercel als „immutable“ ausgeliefert – daher Cache-Buster und no-store.
export class UpdateWatcher {
  static readonly INTERVAL = 30 * 60 * 1000
  private timer: ReturnType<typeof setInterval> | null = null
  private found = false

  constructor(
    private readonly buildId: string,
    private readonly url: string,
    private readonly onUpdate: () => void,
  ) {}

  start() {
    if (!this.buildId || this.buildId === 'dev') return
    document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && this.check())
    this.timer = setInterval(() => this.check(), UpdateWatcher.INTERVAL)
    void this.check()
  }

  async check() {
    if (this.found || !navigator.onLine) return
    try {
      const res = await fetch(`${this.url}?t=${Date.now()}`, { cache: 'no-store' })
      if (!res.ok) return
      const { id } = (await res.json()) as { id?: string }
      if (id && id !== this.buildId) this.notify()
    } catch {
      // offline oder kurz nicht erreichbar – beim nächsten Mal wieder
    }
  }

  private notify() {
    this.found = true
    if (this.timer) clearInterval(this.timer)
    this.onUpdate()
  }
}
