// Schickt eine Test-Benachrichtigung an alle Geräte des angemeldeten Trainers.
// Gibt pro Gerät den Status des Push-Dienstes zurück (Fehlersuche).
import type { SupabaseClient } from '@supabase/supabase-js'
import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'
import { PushSender } from '../../services/PushSender'

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Bitte anmelden' })
  const sender = pushSender()
  const db = (await serverSupabaseClient(event)) as unknown as SupabaseClient // mit dem Token des Trainers → RLS: nur eigene Abos
  const { data, error } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth, device')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  const results = []
  for (const sub of data ?? []) {
    const r = await sender.sendDetailed(sub, { kind: 'results', title: 'Trainerbank', body: 'Benachrichtigungen funktionieren 🎉', url: '/einstellungen', tag: 'test' })
    if (r.result === 'gone') await db.from('push_subscriptions').delete().eq('id', sub.id)
    results.push({ device: sub.device, service: PushSender.host(sub.endpoint), ...r })
  }
  return { sent: results.filter((r) => r.result === 'sent').length, devices: results.length, results }
})
