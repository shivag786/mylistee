/** Food Tower: playing on a shop's page, and the shop's own game pages. */
import { apiClient } from '@/services/apiClient'
import type { AnyGame, GameBox, GameClaim, GameKey, GamePage, GameResult, GameSetup } from './types'

export const gameService = {
  start: (businessSlug: string, game: GameKey) =>
    apiClient.post<{ token: string }>('games/start', { businessSlug, game }),
  /** Tells how far the tower got; asked again, the answer is the same. */
  finish: (token: string, layers: number) =>
    apiClient.post<GameResult>('games/finish', { token, layers }),
  /** The chosen prize, or the sure coins, into the wallet. Needs a signed-in customer. */
  claim: (token: string, prizeId: string | null) =>
    apiClient.post<GameClaim>('games/claim', { token, prizeId }),
}

export const ownerGameService = {
  list: () => apiClient.get<GameBox[]>('business/games'),
  get: (game: AnyGame, page: number) =>
    apiClient.get<GamePage>(`business/games/${game}`, { query: { page } }),
  start: (game: GameKey, setup: GameSetup) =>
    apiClient.post<GamePage>(`business/games/${game}/start`, setup),
  stop: (game: GameKey) => apiClient.post<GamePage>(`business/games/${game}/stop`),
}
