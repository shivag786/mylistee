import { useState } from 'react'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { MESSAGES } from '@/constants/messages'
import { ApiError } from '@/types/api'
import { momentText } from '@/utils/timeLeft'
import { toast } from '@/utils/toast'
import { useTakeOffer } from '../hooks/useRedemption'
import type { CustomerOffer } from '../services/redemptionService'
import { CustomerPhone } from './CustomerPhone'

/** The one question before an offer is used up: is this the right customer, and have they taken it? */
export function TakeOfferDialog({ offer, onClose, onTaken }: { offer: CustomerOffer | null; onClose: () => void; onTaken?: () => void }) {
  const take = useTakeOffer()
  // Keeps its words while it closes.
  const [shown, setShown] = useState(offer)
  if (offer && offer !== shown) setShown(offer)

  function markTaken() {
    if (!offer) return
    take.mutate(offer.id, {
      onSuccess: () => {
        toast.success('Offer taken', `${offer.customerName ?? 'Customer'} · ${offer.title}`)
        onTaken?.()
      },
      onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
      onSettled: onClose,
    })
  }

  return (
    <ConfirmationDialog
      open={offer !== null}
      onOpenChange={(open) => !open && onClose()}
      title={shown?.canGiveLate ? 'Give this offer anyway?' : 'Has the customer taken this offer?'}
      description={
        shown && (
          <span className="block space-y-3">
            <span className="block">
              <b className="text-foreground">{shown.customerName ?? 'Customer'}</b>: {shown.title}
              <span className="mt-1 block">
                <CustomerPhone key={shown.id} half={shown.customerPhone} whole={shown.customerPhoneFull} name={shown.customerName} />
              </span>
            </span>
            <span className="block rounded-xl bg-surface-muted px-3 py-2 text-center">
              Same code on the customer’s phone?
              <b className="block font-mono text-heading font-extrabold tracking-[0.2em] text-foreground">{shown.code}</b>
            </span>
            <span className="block">
              {shown.canGiveLate && shown.expiresAt && `It ended ${momentText(shown.expiresAt)}. `}
              It cannot be used again after this.
            </span>
          </span>
        )
      }
      confirmLabel={shown?.canGiveLate ? 'Yes, give it' : 'Yes, taken'}
      cancelLabel="Not yet"
      isLoading={take.isPending}
      onConfirm={markTaken}
    />
  )
}
