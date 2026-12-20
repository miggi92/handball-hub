import { describe, expect, test } from 'vitest'
import { LeagueMapper, LiveClock, ShotStats, TickerParser, type Shot } from '../shared'

describe('LiveClock', () => {
  test('läuft, pausiert und lässt sich stellen', () => {
    let now = 0
    const c = new LiveClock(undefined, () => now)
    c.start()
    now = 65_000
    expect(c.seconds).toBe(65)
    c.stop()
    now = 200_000
    expect(c.seconds).toBe(65)
    c.set(LiveClock.HALF).start()
    now = 210_000
    expect(c.seconds).toBe(1810)
    // Zustand speichern und wiederherstellen
    const again = new LiveClock(c.toJSON(), () => now + 5_000)
    expect(again.running).toBe(true)
    expect(again.seconds).toBe(1815)
  })
  test('Formate', () => {
    expect(LiveClock.format(754)).toBe('12:34')
    expect(LiveClock.minute(754)).toBe("13'")
    expect(LiveClock.minute(0)).toBe("1'")
  })
})

describe('TickerParser', () => {
  const messages = [
    { game_time: '0', message: 'Spielstand 0:0' },
    { game_time: '95', message: 'Tor durch Nr. 7 (Heimmannschaft)', home_score: '1', guest_score: '0' },
    { game_time: '130', message: '7m-Tor durch Nr. 11 (Gastmannschaft)', home_score: '1', guest_score: '1' },
    { game_time: '300', message: '2-min Strafe für Nr. 4 (Heimmannschaft)' },
    { game_time: '410', message: 'Auszeit Gastmannschaft' },
    { game_time: 'x', message: 'kaputt' },
  ]
  const live = TickerParser.parse({ status_description: 'läuft' }, messages)
  test('Meldungen mit Art, Seite und Spielstand, neueste zuerst', () => {
    expect(live.events).toHaveLength(5)
    expect(live.events[0]).toMatchObject({ t: 410, kind: 'timeout', side: 'guest' })
    expect(live.events.find((e) => e.t === 95)).toMatchObject({ kind: 'goal', side: 'home', score: '1:0' })
    expect(live.events.find((e) => e.t === 130)).toMatchObject({ kind: 'sevenM', side: 'guest' })
    expect(live.events.find((e) => e.t === 300)).toMatchObject({ kind: 'twoMin', side: 'home', score: null })
  })
  test('Spielstand und Zeit aus der letzten Meldung', () => {
    expect(live).toMatchObject({ homeScore: 1, guestScore: 1, time: 410, status: 'läuft' })
  })
  test('unbekannte Antworten führen nicht zum Absturz', () => {
    expect(TickerParser.parse(null, { status: 1 })).toMatchObject({ events: [], homeScore: null, time: null })
  })
})

describe('Live im Spielplan', () => {
  const base = { gID: '1', sGID: '0', gDate: '20.12.26', gHomeTeam: 'A', gGuestTeam: 'B', gHomeGoals: ' ', gGuestGoals: ' ' }
  test('Ticker-Token nur bei laufenden Spielen', () => {
    expect(LeagueMapper.game({ ...base, live: true, gToken: 'abc' }).ticker).toBe('abc')
    expect(LeagueMapper.game({ ...base, live: false, gToken: 'abc' }).ticker).toBeNull()
    expect(LeagueMapper.game({ ...base, live: true, gToken: '' }).ticker).toBeNull()
  })
})

describe('Würfe je Seite', () => {
  const s = (side?: 'own' | 'opp'): Shot => ({ id: 'x', nr: '1', x: 0, y: 9, gx: null, gy: null, result: 'goal', sevenM: false, side })
  test('ohne Angabe zählt ein Wurf zum Gegner', () => {
    const shots = [s(), s('opp'), s('own')]
    expect(ShotStats.side(shots, 'opp')).toHaveLength(2)
    expect(ShotStats.side(shots, 'own')).toHaveLength(1)
  })
})
