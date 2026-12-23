// Spiele für den Festspiel-Status eines Vereins: GET /api/festspielen?og=216&club=TV%20Flein&gender=w
// Antwort mit stale: true = alter Stand; &fresh=1 wartet auf den neuen
export default defineEventHandler((event) => {
  const q = getQuery(event)
  const club = String(q.club ?? '').trim()
  if (!club) throw createError({ statusCode: 400, statusMessage: 'Ungültiger Parameter: club' })
  return festspielenData(event, intParam(q.og ?? 216, 'og'), club, genderParam(q.gender), q.fresh === '1')
})
