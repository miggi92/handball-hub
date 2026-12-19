// Teilt eine Datei über das Teilen-Menü des Geräts (Web Share API) – sonst Download.

export type ShareResult = 'shared' | 'downloaded' | 'cancelled'

export class FileShare {
  constructor(
    private readonly blob: Blob,
    private readonly name: string,
  ) {}

  /** Teilen-Menü öffnen (Handy), sonst herunterladen (Desktop) */
  async share(title: string, text?: string): Promise<ShareResult> {
    const file = new File([this.blob], this.name, { type: this.blob.type || 'application/pdf' })
    if (typeof navigator !== 'undefined' && navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title, text })
        return 'shared'
      } catch (e) {
        // Abbruch durch den Nutzer ist kein Fehler
        if (e instanceof DOMException && e.name === 'AbortError') return 'cancelled'
        // z. B. NotAllowedError (Geste abgelaufen) -> Download als Ausweg
      }
    }
    this.download()
    return 'downloaded'
  }

  download() {
    const url = URL.createObjectURL(this.blob)
    const a = document.createElement('a')
    a.href = url
    a.download = this.name
    document.body.appendChild(a)
    a.click()
    a.remove()
    setTimeout(() => URL.revokeObjectURL(url), 10_000)
  }
}
