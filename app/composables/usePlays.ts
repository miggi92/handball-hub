// Spielzüge einer Mannschaft: laden, anlegen, ändern, löschen
import type { Defense, PlayStep } from '#shared'
import type { PlayRecord } from '~/repositories/TrainerRepository'

export function usePlays(teamId: string) {
  const repo = useTrainerRepo()
  const { data: plays, status, error, refresh } = useAsyncData(`plays-${teamId}`, () => repo.listPlays(teamId), { default: () => [] as PlayRecord[] })

  async function add(play: { name: string | null; defense: Defense; steps: PlayStep[]; otherSteps?: PlayStep[] | null }) {
    const record: PlayRecord = { ...play, id: crypto.randomUUID(), teamId, createdAt: new Date().toISOString() }
    await repo.addPlay(record)
    plays.value = [...plays.value, record]
    return record
  }

  async function update(play: PlayRecord) {
    plays.value = plays.value.map((p) => (p.id === play.id ? play : p))
    await repo.updatePlay(play)
  }

  async function remove(play: PlayRecord) {
    await repo.removePlay(play)
    plays.value = plays.value.filter((p) => p.id !== play.id)
  }

  return { plays, status, error, refresh, add, update, remove }
}
