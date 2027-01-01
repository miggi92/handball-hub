import { describe, expect, test } from 'vitest'
import { TeamAccess } from '../shared'

describe('TeamAccess', () => {
  test('Trainer:in darf alles', () => {
    const a = new TeamAccess('owner')
    expect([a.notes, a.playerInfo, a.manageMembers, a.deleteTeam, a.editShotChart('andere', 'ich')]).toEqual([true, true, true, true, true])
  })
  test('Co-Trainer:in pflegt alles mit, verwaltet aber keine Mitglieder', () => {
    const a = new TeamAccess('coach')
    expect([a.notes, a.playerInfo, a.manageMembers, a.deleteTeam, a.editShotChart('andere', 'ich')]).toEqual([true, true, false, false, true])
  })
  test('Spieler:in liest und erfasst Würfe, ändert nur eigene Wurfbilder', () => {
    const a = new TeamAccess('player')
    expect([a.notes, a.playerInfo, a.addShotCharts, a.manageMembers]).toEqual([false, false, true, false])
    expect(a.editPlays).toBe(false)
    expect(new TeamAccess('coach').editPlays).toBe(true)
    expect(a.editShotChart('ich', 'ich')).toBe(true)
    expect(a.editShotChart('andere', 'ich')).toBe(false)
    expect(a.editShotChart(null, 'ich')).toBe(false)
    expect(a.label).toBe('Spieler:in')
  })
})
