import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Lock, Play } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { shopPreview } from '@/features/store/shopPreview'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { GAME_PICTURE } from '../gameLooks'
import { gameStore, openGames } from '../gameStore'
import type { ShopGame } from '../types'
import { GameStage } from './GameStage'

/**
 * The games running at this shop, on its page. Winning one opens the next. The
 * link in the shop's WhatsApp message (?play=1) opens the game to play now.
 */
export function GameSection({
  slug,
  shop,
  games,
}: {
  slug: string
  shop: string
  games: ShopGame[]
}) {
  const reduce = useReducedMotion()
  const { isAuthenticated } = useAuth()
  const [params, setParams] = useSearchParams()
  const [playing, setPlaying] = useState<{
    game: ShopGame
    waiting: string | null
    round: number
  } | null>(() => {
    if (shopPreview) return null
    // Back from signing in with Google: the win is still waiting.
    const waiting = isAuthenticated ? gameStore.waiting(slug) : null
    const won = waiting && games.find((g) => g.game === waiting.game)
    if (won) return { game: won, waiting: waiting.token, round: 0 }
    if (params.get('play') !== '1') return null
    const open = openGames(games, gameStore.done(slug))
    const now = games.filter((g) => open.has(g.game)).at(-1)
    return now ? { game: now, waiting: null, round: 0 } : null
  })

  const done = gameStore.done(slug)
  const open = openGames(games, done)
  const play = (game: ShopGame) =>
    setPlaying((p) => ({ game, waiting: null, round: (p?.round ?? 0) + 1 }))
  function close() {
    setPlaying(null)
    if (params.has('play')) {
      const rest = new URLSearchParams(params)
      rest.delete('play')
      setParams(rest, { replace: true })
    }
  }
  const nextOf = (g: ShopGame) => games[games.findIndex((x) => x.game === g.game) + 1] ?? null

  if (games.length === 0 && !playing) return null

  return (
    <section
      aria-label="Khelo aur jeeto"
      className="space-y-2.5 rounded-card bg-gold-soft p-3 text-gold-foreground sm:p-5"
    >
      <div className="flex items-baseline justify-between gap-2">
        <h2 className="text-body-lg font-extrabold leading-tight sm:text-title">Khelo aur jeeto</h2>
        <p className="text-small font-semibold sm:text-caption">Jitni baar chaho, free</p>
      </div>
      <ul
        className={cn(
          'grid gap-2 sm:gap-3',
          games.length === 1 ? 'grid-cols-1' : games.length === 2 ? 'grid-cols-2' : 'grid-cols-3',
        )}
      >
        {games.map((g, i) => {
          const canPlay = open.has(g.game)
          const won = g.won || done.includes(g.game)
          return (
            <motion.li
              key={g.game}
              initial={reduce ? false : { opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: i * 0.06 }}
            >
              <button
                type="button"
                onClick={() =>
                  canPlay
                    ? play(g)
                    : toast.info('Yeh level abhi band hai', `Pehle ${games[i - 1].name} jeeto.`)
                }
                className={cn(
                  'flex h-full w-full items-center gap-2 rounded-2xl bg-surface p-2 text-foreground shadow-soft outline-none transition-transform focus-visible:ring-2 focus-visible:ring-primary active:scale-[0.97]',
                  games.length === 1 ? 'flex-row text-left' : 'flex-col text-center',
                )}
              >
                <img
                  src={GAME_PICTURE[g.game]}
                  alt=""
                  loading="lazy"
                  width={240}
                  height={240}
                  className={cn(
                    'size-20 object-contain sm:size-28',
                    !canPlay && 'opacity-45 grayscale',
                  )}
                />
                <span className="flex min-w-0 flex-1 flex-col gap-1.5 self-stretch">
                  <span className="flex-1">
                    <span className="block text-small text-text-secondary">Level {g.level}</span>
                    <span className="block text-caption font-extrabold leading-tight sm:text-body">
                      {g.name}
                    </span>
                  </span>
                  <span
                    className={cn(
                      'inline-flex min-h-9 items-center justify-center gap-1 rounded-button px-2 text-caption font-bold',
                      canPlay
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-surface-muted text-text-secondary',
                    )}
                  >
                    {!canPlay ? (
                      <Lock className="size-4" aria-hidden />
                    ) : won ? (
                      <Check className="size-4" aria-hidden />
                    ) : (
                      <Play className="size-4 fill-current" aria-hidden />
                    )}
                    {!canPlay ? 'Band' : won ? 'Phir se' : 'Khelo'}
                  </span>
                </span>
              </button>
            </motion.li>
          )
        })}
      </ul>

      <Dialog open={playing !== null} onOpenChange={(o) => !o && close()}>
        {playing && (
          <GameStage
            key={`${playing.game.game}-${playing.round}`}
            slug={slug}
            shop={shop}
            game={playing.game}
            waiting={playing.waiting}
            next={nextOf(playing.game)}
            onNext={() => {
              const next = nextOf(playing.game)
              if (next) play(next)
            }}
          />
        )}
      </Dialog>
    </section>
  )
}
