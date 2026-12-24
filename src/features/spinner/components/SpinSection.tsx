import { useMemo, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { shopPreview } from '@/features/store/shopPreview'
import { cn } from '@/utils/cn'
import { markSpinOffered, shouldOfferSpin, spinBox } from '../spinBox'
import { boxSlices } from '../wheel'
import { SpinnerWheel } from './SpinnerWheel'
import { GOLD_BUTTON, Glow, SpinStage } from './SpinStage'

/**
 * Spin & win on the shop page: a slim strip whose button is always open. It
 * opens the game for anyone; a sign-in is asked only to open the box. Someone
 * who scanned the shop's QR is shown the game first, once a day.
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
  if (!spin.available) return null

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Spin & win"
      className="relative flex items-center gap-3 overflow-clip rounded-card bg-stage p-3 text-white sm:gap-5 sm:px-5"
    >
      <Glow className="-left-16 -top-16 size-64" />
      <SpinnerWheel slices={slices} label="gifts and extra spins" className="w-[5.5rem] shrink-0 sm:w-28" />
      <div className="relative flex min-w-0 flex-1 flex-col gap-2 sm:flex-row sm:items-center sm:justify-between sm:gap-4">
        <div className="min-w-0">
          <h2 className="text-body-lg font-extrabold leading-tight sm:text-title">
            Spin &amp; <span className="text-stage-gold">win</span>
          </h2>
          <p className="text-small text-stage-muted sm:text-caption">
            {used ? 'Aaj ka spin ho gaya, kal phir aana' : isAuthenticated ? 'Aaj ka 1 free spin baaki hai' : 'Bina login ke ghumao'}
          </p>
        </div>
        <button
          type="button"
          onClick={() => setOpen(true)}
          className={cn(GOLD_BUTTON, 'h-11 w-full px-6 text-caption shadow-[0_3px_0_var(--stage-gold-edge)] active:shadow-none sm:w-auto')}
        >
          {used ? 'Wheel dekho' : 'SPIN NOW'}
        </button>
      </div>

      <Dialog open={open} onOpenChange={setOpen}>
        {open && <SpinStage business={business} used={used} coins={spin.coins ?? 0} onClose={() => setOpen(false)} />}
      </Dialog>
    </motion.section>
  )
}
