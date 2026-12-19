// Kleine Hilfsfunktionen rund um h4a-Daten

import type { Side, Venue } from './types'

export const otherSide = (s: Side): Side => (s === 'home' ? 'guest' : 'home')

/** Schlüssel zum Wiedererkennen von Personen über Spiele hinweg */
export function nameKey(name: string) {
  return name.toLocaleLowerCase('de').replace(/\s+/g, ' ').trim()
}

/** "49:42" -> 2982 */
export function toSeconds(clock: string) {
  const [m = 0, s = 0] = clock.split(':').map(Number)
  return m * 60 + s
}

/** "20.09.26" -> "2026-09-20" */
export function isoDate(d: string) {
  const [dd = '', mm = '', yy = ''] = d.split('.')
  return `${yy.length === 2 ? '20' + yy : yy}-${mm}-${dd}`
}

/** "TV Flein 2" -> { club: "TV Flein", rank: 2 } */
export function parseTeam(team: string) {
  const name = team.trim()
  const m = /^(.*\S)\s+([2-9])$/.exec(name)
  return m ? { club: m[1]!, rank: Number(m[2]) } : { club: name, rank: 1 }
}

export const H4A = {
  reportUrl: (sGID: string) => `https://spo.handball4all.de/misc/sboPublicReports.php?sGID=${sGID}`,
  leagueUrl: (og: number, lId: number) => `https://www.handball4all.de/home/portal/baden-wuerttembergischer-hv#/league?ogId=${og}&lId=${lId}`,
  mapsUrl: (v: Venue) =>
    `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent([v.name, v.street, `${v.postal} ${v.town}`].filter((s) => s.trim()).join(', '))}`,
}
