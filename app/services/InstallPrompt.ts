// Kapselt die Installation als App (PWA): Chrome/Edge/Samsung liefern ein „beforeinstallprompt“-Ereignis,
// das wir aufheben und später per Button auslösen. iOS kennt das nicht → dort nur Anleitung.

/** Nicht standardisiertes Ereignis von Chromium-Browsern */
export interface BeforeInstallPromptEvent extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

export type InstallState = 'installed' | 'available' | 'ios' | 'manual'

export class InstallPrompt {
  private deferred: BeforeInstallPromptEvent | null = null

  constructor(private readonly onChange: (state: InstallState) => void) {}

  /** Früh aufrufen (Plugin), sonst ist das Ereignis schon vorbei */
  listen() {
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault() // eigener Button statt Mini-Leiste des Browsers
      this.deferred = e as BeforeInstallPromptEvent
      this.onChange(this.state())
    })
    window.addEventListener('appinstalled', () => {
      this.deferred = null
      this.onChange('installed')
    })
    this.onChange(this.state())
  }

  state(): InstallState {
    if (InstallPrompt.standalone()) return 'installed'
    if (this.deferred) return 'available'
    return InstallPrompt.isIos() ? 'ios' : 'manual'
  }

  /** Zeigt den Installationsdialog des Browsers; true = installiert */
  async install() {
    const e = this.deferred
    if (!e) return false
    await e.prompt()
    const { outcome } = await e.userChoice
    this.deferred = null // ein Ereignis lässt sich nur einmal verwenden
    this.onChange(this.state())
    return outcome === 'accepted'
  }

  static standalone() {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  }

  static isIos() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  }
}
