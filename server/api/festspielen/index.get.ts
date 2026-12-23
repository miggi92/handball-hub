// Spiele für den Festspiel-Status eines Vereins: GET /api/festspielen?og=216&club=TV%20Flein&gender=w
export default defineEventHandler((event) => {
  const q = getQuery(event)
  const club = String(q.club ?? '').trim()
  if (!club) throw createError({ statusCode: 400, statusMessage: 'Ungültiger Parameter: club' })
  return cachedFestspielen(event, intParam(q.og ?? 216, 'og'), club, genderParam(q.gender))
})
