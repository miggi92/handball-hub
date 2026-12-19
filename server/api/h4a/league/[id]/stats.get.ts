// Saison-Auswertung aller Mannschaften einer Liga: GET /api/h4a/league/161581/stats?og=216
export default defineEventHandler((event) =>
  cachedLeagueStats(event, intParam(getQuery(event).og ?? 216, 'og'), intParam(getRouterParam(event, 'id'), 'id')),
)
