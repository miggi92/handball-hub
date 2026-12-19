// Zeitgesteuerter Lauf für Push-Benachrichtigungen (GitHub Action oder Vercel Cron).
// Geschützt über "Authorization: Bearer <CRON_SECRET>".
import { NotificationJob } from '../../services/NotificationJob'

export default defineEventHandler(async (event) => {
  assertMethod(event, ['GET', 'POST'])
  const secret = useRuntimeConfig().cronSecret
  if (!secret || getHeader(event, 'authorization') !== `Bearer ${secret}`) {
    throw createError({ statusCode: 401, statusMessage: 'Nicht erlaubt' })
  }
  const db = adminDb(event)
  if (!db) throw createError({ statusCode: 503, statusMessage: 'Supabase Secret Key fehlt' })
  return new NotificationJob(db, h4a, pushSender()).run()
})
