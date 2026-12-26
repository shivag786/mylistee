import { useMemo } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { Countdown } from '@/components/feedback/Countdown'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { cn } from '@/utils/cn'
import { useSpinPlay } from '../useSpinPlay'
import { boxSlices } from '../wheel'
import { SpinnerWheel } from './SpinnerWheel'
import { GOLD_BUTTON, Glow } from './SpinStage'

/**
 * Spin & win on the shop page. One tap opens the game and turns the wheel, for
 * anyone; a sign-in is asked only to open the box. A box not opened yet waits
 * here, locked. Someone who scanned the shop's QR is shown the game first, once
 * a day, and turns the wheel themselves.
 */
export function SpinSection({ business, spin, tableId }: { business: PublicBusiness; spin: SpinState; tableId: string | null }) {
  const reduce = useReducedMotion()
  const slices = useMemo(boxSlices, [])
  const { used, keptTill, opened, isAuthenticated, play, dialog } = useSpinPlay({ business, spin, tableId, offer: true })
  if (!spin.available && !keptTill) return null

  const [title, line, action] = used
    ? ['Another box tomorrow!', 'Today’s spin is done, a new free one comes tomorrow', 'See wheel']
    : keptTill
      ? ['Your box is locked', `Kept for you till ${keptTill}`, 'OPEN BOX']
      : ['Spin and win', isAuthenticated ? '1 free spin today' : '1 free spin today, no login needed', 'SPIN NOW']

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Spin & win"
      className="relative flex items-center gap-3 overflow-clip rounded-card bg-stage p-3 text-white sm:gap-5 sm:px-5"
    >
      <Glow className="-left-16 -top-16 size-64" />
      {/* The same as the button beside it, so only that one is read out. */}
      <motion.button
        type="button"
        onClick={play}
        tabIndex={-1}
        aria-hidden
        animate={reduce || used ? undefined : { rotate: [0, -7, 6, -4, 0] }}
        transition={{ duration: 0.9, repeat: Infinity, repeatDelay: 2.4 }}
        className="relative w-28 shrink-0 sm:w-36"
      >
        {keptTill ? (
          <span className="mx-auto grid size-24 place-items-center rounded-3xl bg-stage-gold text-stage-ink sm:size-28">
            <Lock className="size-12" />
          </span>
        ) : (
          <SpinnerWheel slices={slices} label="gifts and extra spins" />
        )}
      </motion.button>
      <div className="relative flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-body-lg font-extrabold leading-tight sm:text-title">{title}</h2>
          <p className="text-small text-stage-muted sm:text-caption">{line}</p>
          {!used && !keptTill && <Countdown endsAt={spin.endsAt} className="mt-0.5" />}
          {opened && <p className="text-small font-bold text-stage-gold sm:text-caption">{opened}</p>}
        </div>
        <button
          type="button"
          onClick={play}
          className={cn(GOLD_BUTTON, 'h-14 w-full px-4 text-body-lg shadow-[0_4px_0_var(--stage-gold-edge)] active:shadow-none sm:w-auto sm:px-9')}
        >
          {action}
        </button>
      </div>

      {dialog}
    </motion.section>
  )
}
