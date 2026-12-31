/** Food Tower: playing on a shop's page, and the shop's own game pages. */
import { apiClient } from '@/services/apiClient'
import { sizedId, splitSizedId } from '@/features/owner/sizes'
import type { AnyGame, GameBox, GameClaim, GameDish, GameKey, GamePage, GameResult, GameRun, GameSetup, PrizeDraft } from './types'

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

/** A dish as the server sends it: the size beside it. */
type Sized<T> = T & { variant?: string | null }

/** Every size becomes a dish of its own for the page. */
function fromServer(page: GamePage): GamePage {
  const run = (r: GameRun | null): GameRun | null =>
    r && {
      ...r,
      prizes: r.prizes.map((p) => ({
        ...p,
        items: p.items.map((i: Sized<PrizeDraft['items'][number]>) => ({
          productId: sizedId(i.productId, i.variant),
          quantity: i.quantity,
        })),
      })),
    }
  return {
    ...page,
    run: run(page.run),
    last: run(page.last),
    menu: page.menu.map((d: Sized<GameDish>) => ({
      ...d,
      productId: sizedId(d.productId, d.variant),
      dishName: d.name,
      name: d.size ? `${d.name} (${d.size})` : d.name,
    })),
  }
}

const sizes = { sizes: 1 }

export const ownerGameService = {
  list: () => apiClient.get<GameBox[]>('business/games'),
  get: async (game: AnyGame, page: number) =>
    fromServer(await apiClient.get<GamePage>(`business/games/${game}`, { query: { page, ...sizes } })),
  start: (game: GameKey, setup: GameSetup) =>
    apiClient.post<GamePage>(`business/games/${game}/start`, {
      ...setup,
      prizes: setup.prizes.map((p) => ({
        ...p,
        items: p.items.map((i) => ({ ...splitSizedId(i.productId), quantity: i.quantity })),
      })),
    }),
  stop: (game: GameKey) => apiClient.post<GamePage>(`business/games/${game}/stop`),
}
