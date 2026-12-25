import { useState, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { shopPreview } from '@/features/store/shopPreview'
import { SpinStage } from './components/SpinStage'
import { markSpinOffered, openedText, shouldOfferSpin, spinBox } from './spinBox'

/**
 * Spin & win at a shop: where the customer stands today, and the dialog the
 * wheel turns in. `offer` shows the game by itself to someone who scanned the
 * shop's QR, once a day.
 */
export function useSpinPlay({
  business,
  spin,
  tableId,
  offer,
}: {
  business: PublicBusiness
  spin: SpinState
  tableId: string | null
  offer: boolean
}): { used: boolean; keptTill: string | null; opened: string | null; isAuthenticated: boolean; playing: boolean; play: () => void; dialog: ReactNode } {
  const { isAuthenticated } = useAuth()
  const used = Boolean(spin.alreadySpunToday)
  const [open, setOpen] = useState(() => {
    if (!spin.available || used || shopPreview) return false
    const offered = offer && shouldOfferSpin(business.slug, tableId)
    if (offered) markSpinOffered(business.slug)
    // Back from signing in with Google: the box is still waiting.
    return offered || (isAuthenticated && spinBox.get(business.slug) !== null)
  })
  // Tapped here: the wheel is already turning when the game opens.
  const [tapped, setTapped] = useState(false)
  const opened = openedText(spin.opened)

  return {
    used,
    keptTill: used ? null : spinBox.keptTill(business.slug),
    opened,
    isAuthenticated,
    playing: open,
    play: () => {
      setTapped(true)
      setOpen(true)
    },
    dialog: spin.available ? (
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <SpinStage business={business} used={used} opened={opened} spinNow={tapped} onClose={() => setOpen(false)} />}
      </Dialog>
    ) : null,
  }
}
