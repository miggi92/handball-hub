// Vereine für die Auswahl: GET /api/festspielen/vereine?gender=w
import { FestspielenSource } from '../../services/FestspielenSource'

export default defineEventHandler(async (event) => {
  const gender = genderParam(getQuery(event).gender)
  return FestspielenSource.clubs(await festspielenIndex(), gender)
})
