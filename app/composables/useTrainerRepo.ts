import { LocalTrainerRepository } from '~/repositories/LocalTrainerRepository'
import { OfflineTrainerRepository } from '~/repositories/OfflineTrainerRepository'
import { SupabaseTrainerRepository } from '~/repositories/SupabaseTrainerRepository'
import type { TrainerRepository } from '~/repositories/TrainerRepository'

let instance: TrainerRepository | null = null

/**
 * Liefert das passende Repository: Supabase (mit Account, mit Offline-Schicht) oder lokal (Demo-Modus, ohnehin offline).
 */
export function useTrainerRepo(): TrainerRepository {
  if (!instance) {
    instance = useRuntimeConfig().public.demo
      ? new LocalTrainerRepository()
      : new OfflineTrainerRepository(new SupabaseTrainerRepository(useSupabaseClient() as any), localStorage, () => navigator.onLine)
  }
  return instance
}
