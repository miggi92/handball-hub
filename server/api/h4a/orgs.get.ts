// Bezirke eines Verbands: GET /api/h4a/orgs?og=216
export default defineEventHandler((event) => cachedOrgs(intParam(getQuery(event).og ?? 216, 'og')))
