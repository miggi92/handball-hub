// Kapselt die Browser-APIs für Web-Push (Service Worker, Berechtigung, Abo).
import type { NotificationKind } from '#shared'
import type { PushSubscriptionRecord } from '~/repositories/TrainerRepository'

export type PushSupport = 'ok' | 'unsupported' | 'ios-install' // iOS: erst „Zum Home-Bildschirm“

export class PushManager {
  static readonly SW_URL = '/sw.js'
  static readonly DEFAULT_PREFS: Record<NotificationKind, boolean> = { results: true, changes: true, reminders: true }

  static support(): PushSupport {
    if (typeof window === 'undefined') return 'unsupported'
    const ok = 'serviceWorker' in navigator && 'PushManager' in window && 'Notification' in window
    if (ok) return 'ok'
    return PushManager.isIos() && !PushManager.standalone() ? 'ios-install' : 'unsupported'
  }

  static isIos() {
    return /iPhone|iPad|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  }

  static standalone() {
    return window.matchMedia('(display-mode: standalone)').matches || (navigator as { standalone?: boolean }).standalone === true
  }

  static permission(): NotificationPermission {
    return typeof Notification === 'undefined' ? 'denied' : Notification.permission
  }

  /** Grobe Gerätebeschreibung für die Liste der Geräte */
  static deviceLabel() {
    const ua = navigator.userAgent
    const os = /Android/.test(ua) ? 'Android' : PushManager.isIos() ? 'iPhone/iPad' : /Mac/.test(ua) ? 'Mac' : /Windows/.test(ua) ? 'Windows' : 'Linux'
    const browser = /Edg\//.test(ua) ? 'Edge' : /Firefox\//.test(ua) ? 'Firefox' : /Chrome\//.test(ua) ? 'Chrome' : /Safari\//.test(ua) ? 'Safari' : 'Browser'
    return `${browser} auf ${os}`
  }

  async registration() {
    return (await navigator.serviceWorker.getRegistration(PushManager.SW_URL)) ?? navigator.serviceWorker.register(PushManager.SW_URL)
  }

  async current(): Promise<PushSubscription | null> {
    if (PushManager.support() !== 'ok') return null
    const reg = await navigator.serviceWorker.getRegistration(PushManager.SW_URL)
    return reg ? reg.pushManager.getSubscription() : null
  }

  /** Fragt die Berechtigung an und legt ein neues Abo an */
  async subscribe(vapidPublicKey: string): Promise<PushSubscription> {
    const permission = await Notification.requestPermission()
    if (permission !== 'granted') throw new Error('Benachrichtigungen wurden im Browser nicht erlaubt')
    const reg = await this.registration()
    await navigator.serviceWorker.ready
    // Immer ein frisches Abo: ein altes kann beim Push-Dienst schon ungültig sein oder zu einem anderen Schlüssel gehören
    await (await reg.pushManager.getSubscription())?.unsubscribe()
    return reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: PushManager.base64ToBytes(vapidPublicKey) })
  }

  async unsubscribe(): Promise<string | null> {
    const sub = await this.current()
    if (!sub) return null
    await sub.unsubscribe()
    return sub.endpoint
  }

  static toRecord(sub: PushSubscription, prefs: Record<NotificationKind, boolean>): PushSubscriptionRecord {
    const json = sub.toJSON()
    return { endpoint: sub.endpoint, p256dh: json.keys?.p256dh ?? '', auth: json.keys?.auth ?? '', device: PushManager.deviceLabel(), prefs }
  }

  /** VAPID-Schlüssel (base64url) → Bytes */
  static base64ToBytes(b64url: string) {
    const b64 = (b64url + '='.repeat((4 - (b64url.length % 4)) % 4)).replace(/-/g, '+').replace(/_/g, '/')
    return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0))
  }
}
