// Schickt eine Test-Benachrichtigung an alle Geräte des angemeldeten Trainers.
import type { SupabaseClient } from '@supabase/supabase-js'
import { serverSupabaseClient, serverSupabaseUser } from '#supabase/server'

export default defineEventHandler(async (event) => {
  const user = await serverSupabaseUser(event)
  if (!user) throw createError({ statusCode: 401, statusMessage: 'Bitte anmelden' })
  const sender = pushSender()
  const db = (await serverSupabaseClient(event)) as unknown as SupabaseClient // mit dem Token des Trainers → RLS: nur eigene Abos
  const { data, error } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth')
  if (error) throw createError({ statusCode: 500, statusMessage: error.message })
  let sent = 0
  for (const sub of data ?? []) {
    const r = await sender.send(sub, { kind: 'results', title: 'Trainerbank', body: 'Benachrichtigungen funktionieren 🎉', url: '/einstellungen', tag: 'test' })
    if (r === 'sent') sent++
    if (r === 'gone') await db.from('push_subscriptions').delete().eq('id', sub.id)
  }
  return { sent, devices: data?.length ?? 0 }
})
