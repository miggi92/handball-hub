import { readFileSync } from 'node:fs'
import { describe, expect, test } from 'vitest'
import { LeagueMapper, ReportParser, TeamComparison, TeamSeasonAnalyzer } from '../shared'

const text = readFileSync(new URL('./fixtures/report.txt', import.meta.url), 'utf8')
const raw = {
  gID: '1', sGID: '99', gNo: '100001', gDate: '20.09.26', gWDay: 'So', gTime: '17:00',
  gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2', gHomeGoals: '6', gGuestGoals: '5',
  gHomeGoals_1: '3', gGuestGoals_1: '3', gGymnasiumName: 'Musterhalle', gGymnasiumTown: 'Musterstadt',
}
// zweites Spiel ohne Bericht: Unentschieden
const second = { ...raw, gID: '2', sGID: 0, gDate: '27.09.26', gHomeGoals: '20', gGuestGoals: '20', gHomeGoals_1: '10', gGuestGoals_1: '9' }
const games = [LeagueMapper.game(raw), LeagueMapper.game(second)]
const reports = new Map([['99', ReportParser.parse(text, { home: 'TV Musterstadt', guest: 'SU Beispielh. 2' })!]])
const own = TeamSeasonAnalyzer.analyze('SU Beispielh. 2', games, reports)
const opp = TeamSeasonAnalyzer.analyze('TV Musterstadt', games, reports)
const cmp = new TeamComparison(own, opp)

describe('TeamComparison', () => {
  test('Kennzahlen pro Spiel', () => {
    const m = Object.fromEntries(cmp.metrics().map((x) => [x.key, x]))
    expect(m.points).toMatchObject({ own: 0.5, opp: 1.5 })
    expect(m.goalsFor).toMatchObject({ own: 12.5, opp: 13 })
    expect(m.firstHalf).toMatchObject({ own: 6, opp: 6.5 })
    expect(m.sevenM).toMatchObject({ opp: 67, unit: '%' }) // 2/3 im Bericht
    expect(m.twoMin!.own).toBe(1) // nur Spiele mit Bericht zählen
  })
  test('wer vorne liegt, hängt von der Richtung ab', () => {
    const m = Object.fromEntries(cmp.metrics().map((x) => [x.key, x]))
    expect(TeamComparison.leader(m.points!)).toBe('opp')
    expect(TeamComparison.leader({ ...m.goalsAgainst!, own: 10, opp: 12 })).toBe('own')
    expect(TeamComparison.leader({ ...m.goalsAgainst!, own: null })).toBeNull()
  })
  test('Punkteverlauf', () => {
    const race = cmp.pointsRace()
    expect(race.own.map((s) => s.points)).toEqual([0, 1])
    expect(race.opp.map((s) => [s.result, s.points])).toEqual([['S', 2], ['U', 3]])
    expect(race.own[0]).toMatchObject({ opponent: 'TV Musterstadt', score: '5:6' })
  })
  test('Abhängigkeit von den besten Werfer:innen', () => {
    expect(TeamComparison.topShare(opp, 1)).toBe(67) // 4 von 6 Toren
    expect(TeamComparison.topShare(opp, 3)).toBe(100)
  })
  test('Spielphasen als Schnitt pro Spiel mit Bericht', () => {
    const s = cmp.segments('for')
    expect(s.own).toHaveLength(6)
    expect(s.own.reduce((a, b) => a + b, 0)).toBeCloseTo(5, 5)
  })
})
