import { sendNotification, setVapidDetails } from 'web-push'
import type { PushMessage } from '#shared'

export interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
}

export type SendResult = 'sent' | 'gone' | 'failed'

export interface SendOutcome {
  result: SendResult
  status?: number // HTTP-Status des Push-Dienstes
  detail?: string // Antworttext des Push-Dienstes (gekürzt), zur Fehlersuche
}

/** Verschickt Web-Push-Nachrichten mit VAPID. Abgelaufene Abos (410) meldet er als „gone“. */
export class PushSender {
  constructor(vapid: { publicKey: string; privateKey: string; subject: string }) {
    setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
  }

  static configured(cfg: { vapidPrivateKey?: string; public?: { vapidPublicKey?: string } }) {
    return Boolean(cfg.vapidPrivateKey && cfg.public?.vapidPublicKey)
  }

  async send(target: PushTarget, message: PushMessage): Promise<SendResult> {
    return (await this.sendDetailed(target, message)).result
  }

  async sendDetailed(target: PushTarget, message: PushMessage): Promise<SendOutcome> {
    try {
      const res = await sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(message),
        { TTL: 60 * 60 * 12, urgency: message.kind === 'reminders' ? 'normal' : 'high' },
      )
      return { result: 'sent', status: res.statusCode }
    } catch (e) {
      const err = e as { statusCode?: number; body?: string; message: string }
      const host = PushSender.host(target.endpoint)
      const detail = (err.body || err.message || '').slice(0, 300)
      console.warn(`Push an ${host} fehlgeschlagen (${err.statusCode ?? '?'}): ${detail}`)
      // Nur 410 Gone heißt sicher „Abo existiert nicht mehr“; 404 kann auch ein Fehler im Request sein
      return { result: err.statusCode === 410 ? 'gone' : 'failed', status: err.statusCode, detail }
    }
  }

  static host(endpoint: string) {
    try {
      return new URL(endpoint).host
    } catch {
      return 'unbekannt'
    }
  }
}
