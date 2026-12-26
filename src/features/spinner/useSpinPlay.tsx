import { useState, type ReactNode } from 'react'
import { Dialog } from '@/components/ui/dialog'
import { useAuth } from '@/features/auth/hooks/useAuth'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { shopPreview } from '@/features/store/shopPreview'
import { SpinStage } from './components/SpinStage'
import { markSpinOffered, missedToday, openedText, shouldOfferSpin, spinBox } from './spinBox'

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
  const used = Boolean(spin.alreadySpunToday) || missedToday(business.slug)
  const keptTill = used ? null : spinBox.keptTill(business.slug)
  // A box turned while the shop was open can still be opened after it closed.
  const ready = spin.available || keptTill !== null
  const [open, setOpen] = useState(() => {
    if (!ready || used || shopPreview) return false
    const offered = offer && spin.available && shouldOfferSpin(business.slug, tableId)
    if (offered) markSpinOffered(business.slug)
    // Back from signing in with Google: the box is still waiting.
    return offered || (isAuthenticated && spinBox.get(business.slug) !== null)
  })
  // Tapped here: the wheel is already turning when the game opens.
  const [tapped, setTapped] = useState(false)
  const opened = openedText(spin.opened)

  return {
    used,
    keptTill,
    opened,
    isAuthenticated,
    playing: open,
    play: () => {
      setTapped(true)
      setOpen(true)
    },
    // It stays while it is open: the shop may close in the middle of a turn.
    dialog: ready || open ? (
      <Dialog open={open} onOpenChange={setOpen}>
        {open && <SpinStage business={business} used={used} opened={opened} luck={Boolean(spin.luck)} spinNow={tapped} onClose={() => setOpen(false)} />}
      </Dialog>
    ) : null,
  }
}
