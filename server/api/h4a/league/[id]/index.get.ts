// Spielplan + Tabelle: GET /api/h4a/league/161581?og=216
export default defineEventHandler((event) =>
  cachedLeague(intParam(getQuery(event).og ?? 216, 'og'), intParam(getRouterParam(event, 'id'), 'id')),
)
