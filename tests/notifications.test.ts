import { describe, expect, test } from 'vitest'
import { NotificationComposer, ReminderPlanner, ScheduleDiff, type Game } from '../shared'

const game = (over: Partial<Game> = {}): Game => ({
  id: '100',
  reportId: null,
  nr: '1',
  date: '2026-12-20',
  time: '17:00',
  weekday: 'So',
  home: 'TV Musterstadt',
  guest: 'SU Beispielh. 2',
  homeGoals: null,
  guestGoals: null,
  homeHalftime: null,
  guestHalftime: null,
  venue: { id: '9', name: 'Musterhalle', street: '', postal: '', town: 'Musterstadt' },
  comment: null,
  ...over,
})
const team = { id: 't1', teamName: 'SU Beispielh. 2' }

describe('ScheduleDiff', () => {
  test('Ergebnis eingetragen', () => {
    const c = ScheduleDiff.diff([game()], [game({ homeGoals: 25, guestGoals: 23 })])
    expect(c).toHaveLength(1)
    expect(c[0]!.type).toBe('result')
  })
  test('Spielbericht nachträglich erschienen', () => {
    const played = { homeGoals: 25, guestGoals: 23 }
    const c = ScheduleDiff.diff([game(played)], [game({ ...played, reportId: '555' })])
    expect(c.map((x) => x.type)).toEqual(['report'])
  })
  test('Verlegung: Datum, Zeit und Halle', () => {
    const after = game({ date: '2026-12-21', time: '18:30', venue: { id: '10', name: 'Neue Halle', street: '', postal: '', town: 'X' } })
    const c = ScheduleDiff.diff([game()], [after])
    expect(c[0]).toMatchObject({ type: 'moved', fields: ['date', 'time', 'venue'] })
  })
  test('keine Änderung, neue Spiele und gespielte Spiele werden ignoriert', () => {
    const played = game({ homeGoals: 1, guestGoals: 2 })
    expect(ScheduleDiff.diff([game()], [game(), game({ id: '101' })])).toEqual([])
    expect(ScheduleDiff.diff([played], [{ ...played, time: '20:00' }])).toEqual([])
  })
})

describe('ReminderPlanner', () => {
  // 19.12.2026, 18:30 Uhr in Berlin (Winterzeit = UTC+1)
  const evening = new Date('2026-12-19T17:30:00Z')
  const morning = new Date('2026-12-19T08:00:00Z')
  test('am Vortag ab 17 Uhr fällig', () => {
    expect(ReminderPlanner.due([game()], evening, []).map((g) => g.id)).toEqual(['100'])
    expect(ReminderPlanner.due([game()], morning, [])).toEqual([])
  })
  test('nicht doppelt und nicht für andere Tage', () => {
    expect(ReminderPlanner.due([game()], evening, ['100'])).toEqual([])
    expect(ReminderPlanner.due([game({ date: '2026-12-22' })], evening, [])).toEqual([])
  })
  test('Zeitzone: kurz vor Mitternacht UTC ist in Berlin schon der nächste Tag', () => {
    expect(ReminderPlanner.local(new Date('2026-12-19T23:30:00Z'), 'Europe/Berlin')).toEqual({ date: '2026-12-20', hour: 0 })
  })
  test('prune behält nur kommende Spiele', () => {
    const games = [game(), game({ id: '99', date: '2026-12-01' })]
    expect(ReminderPlanner.prune(['100', '99', 'x'], games, evening)).toEqual(['100'])
  })
})

describe('NotificationComposer', () => {
  test('Ergebnis aus Sicht der Mannschaft', () => {
    const [m] = NotificationComposer.changes(team, [{ type: 'result', game: game({ homeGoals: 25, guestGoals: 23 }) }])
    expect(m).toMatchObject({ kind: 'results', title: 'Niederlage: TV Musterstadt – SU Beispielh. 2 25:23', url: '/teams/t1/spiel/100' })
  })
  test('Spiele anderer Mannschaften werden nicht gemeldet', () => {
    const other = game({ home: 'A', guest: 'B', homeGoals: 1, guestGoals: 0 })
    expect(NotificationComposer.changes(team, [{ type: 'result', game: other }])).toEqual([])
  })
  test('Verlegung und Erinnerung', () => {
    const before = game()
    const after = game({ time: '18:30' })
    const [moved] = NotificationComposer.changes(team, [{ type: 'moved', game: after, before, fields: ['time'] }])
    expect(moved).toMatchObject({ kind: 'changes', title: 'Spiel verlegt: bei TV Musterstadt' })
    expect(moved!.body).toBe('Anpfiff geändert – jetzt So 20.12.26 18:30 Uhr, Musterhalle')
    const [r] = NotificationComposer.reminders(team, [after])
    expect(r).toMatchObject({ kind: 'reminders', title: 'Morgen 18:30 Uhr: bei TV Musterstadt', body: 'Musterhalle, Musterstadt' })
    // Antippen öffnet die Gegneranalyse, Knöpfe für PDF und Route
    expect(r!.url).toBe('/teams/t1/gegner/TV%20Musterstadt')
    expect(r!.actions?.map((a) => a.action)).toEqual(['pdf', 'route'])
    expect(r!.actions![0]!.url).toBe('/teams/t1/gegner/TV%20Musterstadt?pdf=1')
    expect(r!.actions![1]!.url).toMatch(/^https:\/\/www\.google\.com\/maps/)
  })
  test('Erinnerung mit Kurzinfo zum Gegner (Platz, Punkte, Form)', () => {
    const next = game()
    const played = [
      game({ id: '1', date: '2026-11-01', home: 'TV Musterstadt', guest: 'X', homeGoals: 30, guestGoals: 20 }),
      game({ id: '2', date: '2026-11-08', home: 'Y', guest: 'TV Musterstadt', homeGoals: 25, guestGoals: 20 }),
      game({ id: '3', date: '2026-11-15', home: 'TV Musterstadt', guest: 'Z', homeGoals: 22, guestGoals: 22 }),
    ]
    const table = [{ rank: 3, teamId: 'x', team: 'TV Musterstadt', short: 'TV Musterstadt', played: 3, won: 1, draw: 1, lost: 1, goalsFor: 72, goalsAgainst: 67, pointsPlus: 3, pointsMinus: 3 }]
    const [r] = NotificationComposer.reminders(team, [next], { table, games: [...played, next] })
    expect(r!.body).toBe('Musterhalle, Musterstadt\nGegner: 3. Platz · 3:3 Punkte · Form S N U')
  })
})
