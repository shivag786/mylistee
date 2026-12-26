import { useState, type ReactNode } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { shopPreview } from '@/features/store/shopPreview'
import { GameStage } from './components/GameStage'
import { gameStore, openGames } from './gameStore'
import type { GameKey, ShopGame } from './types'

/**
 * Playing the games of a shop: which are open (winning one opens the next), and
 * the dialog the game runs in. The link in the shop's WhatsApp message (?play=1)
 * opens the game to play now.
 */
export function useGamePlay(
  slug: string,
  shop: string,
  games: ShopGame[],
): { play: (game: ShopGame) => void; open: Set<GameKey>; done: GameKey[]; playing: boolean; dialog: ReactNode } {
  const { isAuthenticated } = useAuth()
  const [params, setParams] = useSearchParams()
  const [now, setNow] = useState<{ game: ShopGame; waiting: string | null; round: number } | null>(() => {
    if (shopPreview) return null
    // Back from signing in with Google: the win is still waiting.
    const waiting = isAuthenticated ? gameStore.waiting(slug) : null
    const won = waiting && games.find((g) => g.game === waiting.game)
    if (won) return { game: won, waiting: waiting.token, round: 0 }
    if (params.get('play') !== '1') return null
    const open = openGames(games, gameStore.done(slug))
    const next = games.filter((g) => open.has(g.game) && !g.nextAt).at(-1)
    return next ? { game: next, waiting: null, round: 0 } : null
  })

  const done = gameStore.done(slug)
  const play = (game: ShopGame) => setNow((p) => ({ game, waiting: null, round: (p?.round ?? 0) + 1 }))
  function close() {
    setNow(null)
    if (params.has('play')) {
      const rest = new URLSearchParams(params)
      rest.delete('play')
      setParams(rest, { replace: true })
    }
  }
  const after = now && games[games.findIndex((g) => g.game === now.game.game) + 1]
  // One that waits for its prizes can not be played yet.
  const next = after && !after.nextAt ? after : null

  return {
    play,
    open: openGames(games, done),
    done,
    playing: now !== null,
    dialog: (
      <Dialog open={now !== null} onOpenChange={(o) => !o && close()}>
        {now && (
          <GameStage
            key={`${now.game.game}-${now.round}`}
            slug={slug}
            shop={shop}
            game={now.game}
            waiting={now.waiting}
            next={next}
            onNext={() => next && play(next)}
          />
        )}
      </Dialog>
    ),
  }
}
