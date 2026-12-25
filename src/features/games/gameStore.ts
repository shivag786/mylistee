import { storage } from '@/utils/storage'
import type { GameKey, ShopGame } from './types'

/**
 * Kept on this device: which games were won (a guest's levels open too), and a
 * win waiting for its sign-in, as Google may leave the page. Only the key of
 * the win is here; what it is worth is on the server.
 */
const doneKey = (slug: string) => `listee.games.done.${slug}`
const waitKey = (slug: string) => `listee.games.waiting.${slug}`
/** The server keeps it for an hour; let go a little sooner. */
const KEEP_MS = 55 * 60_000

function read<T>(key: string): T | null {
  try {
    return JSON.parse(storage.get(key) ?? 'null') as T | null
  } catch {
    return null
  }
}

export const gameStore = {
  done(slug: string): GameKey[] {
    const list = read<GameKey[]>(doneKey(slug))
    return Array.isArray(list) ? list : []
  },
  setDone(slug: string, game: GameKey): void {
    storage.set(doneKey(slug), JSON.stringify([...new Set([...gameStore.done(slug), game])]))
  },
  wait(slug: string, game: GameKey, token: string): void {
    storage.set(waitKey(slug), JSON.stringify({ game, token, at: Date.now() }))
  },
  waiting(slug: string, now = Date.now()): { game: GameKey; token: string } | null {
    const w = read<{ game: GameKey; token: string; at: number }>(waitKey(slug))
    return w && typeof w.token === 'string' && now - Number(w.at) < KEEP_MS
      ? { game: w.game, token: w.token }
      : null
  },
  clear(slug: string): void {
    storage.remove(waitKey(slug))
  },
}

/** Games open to play: the first one, and each one after a game that was won. */
export function openGames(games: ShopGame[], done: GameKey[]): Set<GameKey> {
  const won = (g?: ShopGame) => g !== undefined && (g.won || done.includes(g.game))
  return new Set(games.filter((g, i) => i === 0 || won(games[i - 1]) || won(g)).map((g) => g.game))
}
