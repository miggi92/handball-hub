// Laufende Spiele einer Liga (mit Ticker-Token): GET /api/h4a/league/161581/live?og=216 – 30 s Cache
export default defineEventHandler((event) =>
  cachedLiveGames(intParam(getQuery(event).og ?? 216, 'og'), intParam(getRouterParam(event, 'id'), 'id')),
)
