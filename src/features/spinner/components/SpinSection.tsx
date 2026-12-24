import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Lock } from 'lucide-react'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { shopPreview } from '@/features/store/shopPreview'
import { cn } from '@/utils/cn'
import { markSpinOffered, openedText, shouldOfferSpin, spinBox } from '../spinBox'
import { boxSlices } from '../wheel'
import { SpinnerWheel } from './SpinnerWheel'
import { GOLD_BUTTON, Glow, SpinStage } from './SpinStage'

/**
 * Spin & win on the shop page. One tap opens the game and turns the wheel, for
 * anyone; a sign-in is asked only to open the box. A box not opened yet waits
 * here, locked. Someone who scanned the shop's QR is shown the game first, once
 * a day, and turns the wheel themselves.
 */
export function SpinSection({ business, spin, tableId }: { business: PublicBusiness; spin: SpinState; tableId: string | null }) {
  const reduce = useReducedMotion()
  const { isAuthenticated } = useAuth()
  const used = Boolean(spin.alreadySpunToday)
  const slices = useMemo(boxSlices, [])
  const [open, setOpen] = useState(() => {
    if (!spin.available || used || shopPreview) return false
    const offer = shouldOfferSpin(business.slug, tableId)
    if (offer) markSpinOffered(business.slug)
    // Back from signing in with Google: the box is still waiting.
    return offer || (isAuthenticated && spinBox.get(business.slug) !== null)
  })
  // Tapped here: the wheel is already turning when the game opens.
  const [tapped, setTapped] = useState(false)
  if (!spin.available) return null

  const keptTill = used ? null : spinBox.keptTill(business.slug)
  const opened = openedText(spin.opened)
  const play = () => {
    setTapped(true)
    setOpen(true)
  }
  const [title, line, action] = used
    ? ['Kal phir ek box!', 'Aaj ka spin ho gaya, kal naya free spin', 'Wheel dekho']
    : keptTill
      ? ['Aapka box band hai', `${keptTill} tak aapke liye rakha hai`, 'BOX KHOLO']
      : ['Ghumao aur jeeto', isAuthenticated ? 'Aaj ka 1 free spin' : 'Aaj ka 1 free spin, bina login', 'SPIN NOW']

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

      <Dialog open={open} onOpenChange={setOpen}>
        {open && <SpinStage business={business} used={used} opened={opened} spinNow={tapped} onClose={() => setOpen(false)} />}
      </Dialog>
    </motion.section>
  )
}
