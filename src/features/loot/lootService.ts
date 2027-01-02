import { apiClient } from '@/services/apiClient'
import type { LootResult } from './types'

export const lootService = {
  /** One finished play, for the admin's count. */
  played: (businessSlug: string, result: LootResult) =>
    apiClient.post<null>('loot/plays', { businessSlug, source: 'web', caught: result.caught, won: result.won }),
}
