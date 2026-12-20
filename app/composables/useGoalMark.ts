// Zeichen-Konvention des Wurfbild-Bogens (wird gemerkt, der Bogen ist meist jedes Mal derselbe)
import type { GoalMark } from '#shared'

const KEY = 'trainerbank-goal-mark'
const read = (): GoalMark => {
  const v = import.meta.client ? localStorage.getItem(KEY) : null
  return v === 'x' || v === 'none' ? v : 'o'
}

export const GOAL_MARK_ITEMS: { label: string; value: GoalMark }[] = [
  { label: '○ Kreis = Tor, × = kein Tor', value: 'o' },
  { label: '× Kreuz = Tor, ○ = kein Tor', value: 'x' },
  { label: 'Keine Unterscheidung (Ergebnis offen)', value: 'none' },
]

export function useGoalMark() {
  const mark = useState<GoalMark>('goal-mark', read)
  watch(mark, (v) => localStorage.setItem(KEY, v))
  return mark
}
