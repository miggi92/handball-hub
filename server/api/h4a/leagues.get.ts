// Ligen eines Verbands oder Bezirks: GET /api/h4a/leagues?og=216&o=231
export default defineEventHandler((event) => {
  const q = getQuery(event)
  const og = intParam(q.og ?? 216, 'og')
  const o = q.o ? intParam(q.o, 'o') : undefined
  return cachedLeagues(og, o === og ? undefined : o)
})
