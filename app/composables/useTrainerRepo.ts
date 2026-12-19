import { LocalTrainerRepository } from '~/repositories/LocalTrainerRepository'
import { SupabaseTrainerRepository } from '~/repositories/SupabaseTrainerRepository'
import type { TrainerRepository } from '~/repositories/TrainerRepository'

let instance: TrainerRepository | null = null

/** Liefert das passende Repository: Supabase (mit Account) oder lokal (Demo-Modus). */
export function useTrainerRepo(): TrainerRepository {
  if (!instance) {
    instance = useRuntimeConfig().public.demo
      ? new LocalTrainerRepository()
      : new SupabaseTrainerRepository(useSupabaseClient() as any)
  }
  return instance
}
