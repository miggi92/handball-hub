// Teilt reinen Text über das Teilen-Menü des Geräts – sonst in die Zwischenablage.
import type { LinkShareResult } from './LinkShare'

export class TextShare {
  constructor(private readonly text: string) {}

  async share(): Promise<LinkShareResult> {
    if (typeof navigator !== 'undefined' && navigator.share) {
      try {
        await navigator.share({ text: this.text })
        return 'shared'
      } catch (e) {
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
      }
    }
    return this.copy()
  }

  async copy(): Promise<LinkShareResult> {
    try {
      await navigator.clipboard.writeText(this.text)
      return 'copied'
    } catch {
      return 'failed'
    }
  }
}
