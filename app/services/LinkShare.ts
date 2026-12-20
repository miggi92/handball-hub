// Teilt einen Link über das Teilen-Menü des Geräts (z. B. WhatsApp) – sonst in die Zwischenablage.

export type LinkShareResult = 'shared' | 'copied' | 'cancelled' | 'failed'

export class LinkShare {
  constructor(private readonly url: string) {}

  async share(title: string, text: string): Promise<LinkShareResult> {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ title, text, url: this.url })
        return 'shared'
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      }
    }
    return this.copy()
  }

  async copy(): Promise<LinkShareResult> {
    try {
      await navigator.clipboard.writeText(this.url)
      return 'copied'
    } catch {
      return 'failed'
    }
  }
}
