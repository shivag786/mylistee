import type { RefObject } from 'react'
import { motion } from 'framer-motion'
import { Coins, Gift, Heart } from 'lucide-react'
import { formatRupees } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'
import { LIVES } from '../engine/levels'
import type { SafePoint, ShopGame } from '../types'

const CHIP = 'rounded-full bg-surface text-foreground shadow-medium'

/** What is over the picture while playing: how far, lives, the meter, and the coins that are safe. */
export function GameHud({
  game,
  layers,
  lives,
  banner,
  signedIn,
  timed,
  meter,
  meterText,
}: {
  game: ShopGame
  layers: number
  lives: number
  /** The flag just reached. */
  banner: SafePoint | null
  /** A guest is not told which prize it is. */
  signedIn: boolean
  timed: boolean
  /** Written every frame by the game, so React does not draw 60 times a second. */
  meter: RefObject<HTMLDivElement | null>
  meterText: RefObject<HTMLSpanElement | null>
}) {
  const kept = game.safe.filter((s) => s.at <= layers && (s.coins > 0 || s.prize)).at(-1)
  return (
    <div className="pointer-events-none absolute inset-x-0 top-16 z-10 mx-auto max-w-xl px-4">
      <div className="mr-5 pt-3">
        <div
          className="relative h-4 rounded-full bg-surface/90 shadow-medium"
          role="img"
          aria-label={`${layers} / ${game.goal} layer`}
        >
          <motion.div
            className="h-full origin-left rounded-full bg-success"
            initial={false}
            animate={{ scaleX: layers / game.goal }}
            transition={{ type: 'spring', stiffness: 260, damping: 26 }}
          />
          {game.safe.map((s) => (
            <span
              key={s.at}
              style={{ left: `${(s.at / game.goal) * 100}%` }}
              className={cn(
                'absolute top-1/2 grid size-8 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full text-caption font-extrabold shadow-medium',
                layers >= s.at
                  ? 'bg-success text-success-foreground'
                  : 'bg-gold text-gold-foreground',
              )}
            >
              {s.at}
            </span>
          ))}
          <span
            className={cn(
              'absolute -right-5 top-1/2 grid size-10 -translate-y-1/2 place-items-center text-body font-extrabold',
              CHIP,
            )}
          >
            {game.goal}
          </span>
        </div>
      </div>

      <div className="mt-5 flex items-start justify-between gap-2">
        <div
          className={cn('flex items-center gap-0.5 px-2.5 py-1.5', CHIP)}
          role="img"
          aria-label={`${lives} lives left`}
        >
          {Array.from({ length: LIVES }, (_, i) => (
            <Heart
              key={i}
              className={cn(
                'size-5',
                i < lives ? 'fill-primary text-primary' : 'text-text-disabled',
              )}
              aria-hidden
            />
          ))}
        </div>
        {kept && !banner && (
          <span className="flex items-center gap-1 rounded-full bg-success px-3 py-1.5 text-small font-bold text-success-foreground shadow-medium">
            {kept.prize ? (
              <>
                <Gift className="size-4" aria-hidden /> 1 prize safe
              </>
            ) : (
              <>
                <Coins className="size-4" aria-hidden /> {kept.coins} coins safe
              </>
            )}
          </span>
        )}
        <div className={cn('w-28 px-3 py-1.5', CHIP, 'rounded-2xl', !timed && 'invisible')}>
          <span ref={meterText} className="block text-small font-bold leading-tight" />
          <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
            <div ref={meter} className="h-full origin-left bg-primary" />
          </div>
        </div>
      </div>

      <motion.p
        key={layers}
        initial={{ scale: 1.35 }}
        animate={{ scale: 1 }}
        aria-live="polite"
        className="text-center text-display font-extrabold text-white [text-shadow:0_3px_10px_rgb(0_0_0/0.45)]"
      >
        {layers}
      </motion.p>

      {banner && (
        <motion.div
          role="status"
          initial={{ opacity: 0, scale: 0.7 }}
          animate={{ opacity: 1, scale: 1 }}
          transition={{ type: 'spring', stiffness: 380, damping: 20 }}
          className="mx-auto flex max-w-sm items-center gap-3 rounded-card bg-gold px-4 py-3 text-gold-foreground shadow-floating"
        >
          {banner.prize ? (
            <Gift className="size-10 shrink-0" aria-hidden />
          ) : (
            <Coins className="size-10 shrink-0" aria-hidden />
          )}
          <div>
            <p className="text-title font-extrabold leading-tight">{banner.prize ? 'You won a prize!' : `${banner.at} layers, safe!`}</p>
            <p className="text-caption font-semibold">
              {banner.prize
                ? `${signedIn ? `${banner.prize.name} for ${formatRupees(banner.prize.price)}` : 'It'} is yours.${game.prizes > 0 ? ' Go on for a bigger one!' : ''}`
                : banner.coins > 0
                ? `${banner.coins} coins are yours, even if you lose now.`
                : 'The flag is up. Keep going!'}
            </p>
          </div>
        </motion.div>
      )}
    </div>
  )
}
