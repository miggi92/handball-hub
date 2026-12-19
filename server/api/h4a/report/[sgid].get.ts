// Geparster Spielbericht: GET /api/h4a/report/3498881?home=TB%20Richen&guest=Bottwar%20SG%202
export default defineEventHandler(async (event) => {
  const sgid = String(intParam(getRouterParam(event, 'sgid'), 'sgid'))
  const { home, guest } = getQuery(event) as { home?: string; guest?: string }
  const report = await reportStore(event).get(sgid, { home, guest })
  if (!report) throw createError({ statusCode: 404, statusMessage: 'Kein Spielbericht vorhanden' })
  setHeader(event, 'Cache-Control', 'public, max-age=3600')
  return report
})
