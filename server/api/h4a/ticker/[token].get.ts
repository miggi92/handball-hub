// Liveticker eines laufenden Spiels: GET /api/h4a/ticker/<token> – 10 s Cache (der Ticker selbst aktualisiert alle 15 s)
export default defineEventHandler((event) => {
  const token = String(getRouterParam(event, 'token') ?? '')
  if (!/^[A-Za-z0-9_-]{4,100}$/.test(token)) throw createError({ statusCode: 400, statusMessage: 'Ungültiger Ticker-Token' })
  return cachedTicker(token)
})
