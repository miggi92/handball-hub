import { sendNotification, setVapidDetails } from 'web-push'
import type { PushMessage } from '#shared'

export interface PushTarget {
  endpoint: string
  p256dh: string
  auth: string
}

export type SendResult = 'sent' | 'gone' | 'failed'

/** Verschickt Web-Push-Nachrichten mit VAPID. Abgelaufene Abos meldet er als „gone“. */
export class PushSender {
  constructor(vapid: { publicKey: string; privateKey: string; subject: string }) {
    setVapidDetails(vapid.subject, vapid.publicKey, vapid.privateKey)
  }

  static configured(cfg: { vapidPrivateKey?: string; public?: { vapidPublicKey?: string } }) {
    return Boolean(cfg.vapidPrivateKey && cfg.public?.vapidPublicKey)
  }

  async send(target: PushTarget, message: PushMessage): Promise<SendResult> {
    try {
      await sendNotification(
        { endpoint: target.endpoint, keys: { p256dh: target.p256dh, auth: target.auth } },
        JSON.stringify(message),
        { TTL: 60 * 60 * 12, urgency: message.kind === 'reminders' ? 'normal' : 'high' },
      )
      return 'sent'
    } catch (e) {
      const status = (e as { statusCode?: number }).statusCode
      if (status === 404 || status === 410) return 'gone'
      console.warn(`Push fehlgeschlagen (${status ?? '?'}): ${(e as Error).message}`)
      return 'failed'
    }
  }
}
