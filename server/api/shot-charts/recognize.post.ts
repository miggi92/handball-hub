// Erkennt Würfe auf dem Foto eines Wurfbild-Bogens. Nur für angemeldete Trainer (kostet API-Guthaben).
// Body: { image: JPEG als Base64 (ohne data:-Präfix), width, height }; Antwort: RecognizedSheet (Pixel).
import Anthropic from '@anthropic-ai/sdk'
import { serverSupabaseUser } from '#supabase/server'
import { ShotChartRecognizer } from '../../services/ShotChartRecognizer'

const MAX_BASE64 = 4_000_000 // Vercel erlaubt ~4,5 MB pro Anfrage; die App schickt ~0,5–1 MB

export default defineEventHandler(async (event) => {
  const config = useRuntimeConfig(event)
  if (!config.anthropicApiKey) throw createError({ statusCode: 501, statusMessage: 'Bilderkennung ist nicht eingerichtet' })
  if (!config.public.demo) {
    const user = await serverSupabaseUser(event)
    if (!user) throw createError({ statusCode: 401, statusMessage: 'Bitte anmelden' })
  }
  const body = await readBody<{ image?: string; width?: number; height?: number }>(event)
  const image = typeof body?.image === 'string' ? body.image : ''
  const width = Number(body?.width)
  const height = Number(body?.height)
  if (!image || image.length > MAX_BASE64 || !/^[A-Za-z0-9+/=]+$/.test(image.slice(0, 200)) || !(width > 0) || !(height > 0)) {
    throw createError({ statusCode: 400, statusMessage: 'Ungültiges Bild' })
  }
  try {
    return await new ShotChartRecognizer(config.anthropicApiKey).recognize(image, { width, height })
  } catch (e) {
    if (e instanceof Anthropic.RateLimitError) throw createError({ statusCode: 429, statusMessage: 'Gerade zu viele Anfragen – bitte gleich nochmal' })
    if (e instanceof Anthropic.AuthenticationError) throw createError({ statusCode: 502, statusMessage: 'API-Schlüssel für die Bilderkennung ungültig' })
    if (e instanceof Anthropic.APIError) throw createError({ statusCode: 502, statusMessage: `Bilderkennung fehlgeschlagen (${e.status ?? 'Netz'})` })
    throw createError({ statusCode: 422, statusMessage: (e as Error).message })
  }
})
