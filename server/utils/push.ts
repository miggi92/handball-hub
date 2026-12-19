// Helfer für Push-Benachrichtigungen (VAPID-Konfiguration, Absender)
import { PushSender } from '../services/PushSender'

export function pushSender() {
  const cfg = useRuntimeConfig()
  if (!PushSender.configured(cfg)) {
    throw createError({ statusCode: 503, statusMessage: 'Push ist nicht eingerichtet (VAPID-Schlüssel fehlen)' })
  }
  return new PushSender({ publicKey: cfg.public.vapidPublicKey, privateKey: cfg.vapidPrivateKey, subject: cfg.vapidSubject })
}
