import { describe, expect, test } from 'vitest'
import { ImageFit, LeagueMapper, ShotChartCatalog } from '../shared'

const raw = { gID: '1', sGID: '9', gNo: '1', gDate: '11.10.26', gWDay: 'So', gTime: '16:45', gHomeTeam: 'TV Musterstadt', gGuestTeam: 'SU Beispielh. 2',
  gHomeGoals: '26', gGuestGoals: '19', gHomeGoals_1: '12', gGuestGoals_1: '10', gGymnasiumName: 'Halle', gGymnasiumTown: 'Ort' }
const g1 = LeagueMapper.game(raw)
const g2 = LeagueMapper.game({ ...raw, gID: '2', gDate: '15.11.26', gHomeTeam: 'SU Beispielh. 2', gGuestTeam: 'HC Anders' })
const future = LeagueMapper.game({ ...raw, gID: '3', gDate: '20.12.26', gHomeGoals: ' ', gGuestGoals: ' ', gHomeGoals_1: ' ', gGuestGoals_1: ' ' })
const games = [g1, g2, future]

describe('ImageFit', () => {
  test('verkleinert proportional, vergrößert nicht', () => {
    expect(ImageFit.maxSide({ width: 3000, height: 4000 }, 2000)).toEqual({ width: 1500, height: 2000 })
    expect(ImageFit.maxSide({ width: 800, height: 600 }, 2000)).toEqual({ width: 800, height: 600 })
    expect(ImageFit.contain({ width: 100, height: 50 }, { width: 400, height: 400 }, true)).toEqual({ width: 400, height: 200 })
    expect(ImageFit.contain({ width: 0, height: 50 }, { width: 400, height: 400 })).toEqual({ width: 0, height: 0 })
  })
})

describe('ShotChartCatalog', () => {
  const base = { notes: null, takenOn: null, createdAt: '2026-12-19T10:00:00Z' }
  test('sortiert nach Spieldatum und beschriftet', () => {
    const list = ShotChartCatalog.entries(
      [
        { ...base, id: 'a', gameId: '1' },
        { ...base, id: 'b', gameId: null, takenOn: '2026-11-01' },
        { ...base, id: 'c', gameId: '2' },
        { ...base, id: 'd', gameId: 'weg' }, // Spiel nicht (mehr) im Spielplan
      ],
      games,
    )
    expect(list.map((e) => e.chart.id)).toEqual(['d', 'c', 'b', 'a'])
    expect(list.find((e) => e.chart.id === 'a')).toMatchObject({ date: '2026-10-11', title: 'TV Musterstadt – SU Beispielh. 2 (26:19)' })
    expect(list.find((e) => e.chart.id === 'd')).toMatchObject({ game: null, date: '2026-12-19', title: 'Wurfbild' })
  })
  test('Spielauswahl: nur Spiele des Gegners bis heute', () => {
    expect(ShotChartCatalog.gameOptions(games, 'SU Beispielh. 2', '2026-12-19').map((g) => g.id)).toEqual(['2', '1'])
    expect(ShotChartCatalog.gameOptions(games, 'HC Anders', '2026-12-19').map((g) => g.id)).toEqual(['2'])
  })
})
