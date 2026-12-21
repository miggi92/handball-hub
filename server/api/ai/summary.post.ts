// KI-Zusammenfassung erstellen. Nur für angemeldete Nutzer:innen (kostet API-Guthaben).
// Body: { kind: 'game' | 'opponent', facts: Datenblatt aus AiFacts }; Antwort: AiSummary.
import Anthropic from '@anthropic-ai/sdk'
import { serverSupabaseUser } from '#supabase/server'
import { AiFacts } from '#shared'
import { AiSummarizer } from '../../services/AiSummarizer'

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!config.anthropicApiKey) throw createError({ statusCode: 501, statusMessage: 'KI-Zusammenfassung ist nicht eingerichtet' })
  if (!config.public.demo) {
    const user = await serverSupabaseUser(event)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Bitte anmelden' })
  }
  const body = await readBody<{ kind?: string; facts?: string }>(event)
  const kind = body?.kind === 'game' || body?.kind === 'opponent' ? body.kind : null
  const facts = typeof body?.facts === 'string' ? body.facts.trim() : ''
  if (!kind || !facts || facts.length > AiFacts.MAX_LENGTH + 100) throw createError({ statusCode: 400, statusMessage: 'Ungültige Anfrage' })
  try {
    return await new AiSummarizer(config.anthropicApiKey).summarize(kind, facts)
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw createError({ statusCode: 429, statusMessage: 'Gerade zu viele Anfragen – bitte gleich nochmal' })
    if (e instanceof Anthropic.AuthenticationError) throw createError({ statusCode: 502, statusMessage: 'API-Schlüssel für die KI ungültig' })
    if (e instanceof Anthropic.APIError) throw createError({ statusCode: 502, statusMessage: `KI-Zusammenfassung fehlgeschlagen (${e.status ?? 'Netz'})` })
    throw createError({ statusCode: 422, statusMessage: (e as Error).message })
  }
})
