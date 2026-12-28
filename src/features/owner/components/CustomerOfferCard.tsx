import type { ReactNode } from 'react'
import { CheckCircle2, Clock } from 'lucide-react'
import { motion, useReducedMotion } from 'framer-motion'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { cn } from '@/utils/cn'
import { momentText } from '@/utils/timeLeft'
import type { CustomerOffer } from '../services/redemptionService'
import { CustomerPhone } from './CustomerPhone'
import { rupees, untilLabel } from './grow/growTime'

interface CustomerOfferCardProps {
  /** Without its code it is only to look at. */
  offer: Omit<CustomerOffer, 'code' | 'canGiveLate'> &
    Partial<Pick<CustomerOffer, 'code' | 'canGiveLate'>>
  onTake?: () => void
  /** Beside its state. */
  badge?: ReactNode
}

/** One customer's offer: who, what, till when, and the button once it is given. */
export function CustomerOfferCard({ offer, onTake, badge }: CustomerOfferCardProps) {
  const reduce = useReducedMotion()
  const expired = offer.status === 'expired'
  const name = offer.customerName ?? 'Customer'

  return (
    <motion.li
      className="min-w-0"
      layout={!reduce}
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
    >
      <Card
        padding="sm"
        className={cn('flex h-full flex-col gap-3', expired && 'bg-surface-muted')}
      >
        <div className="flex items-center gap-3">
          <span
            aria-hidden
            className={cn(
              'grid size-11 shrink-0 place-items-center rounded-full text-body font-extrabold',
              expired ? 'bg-border text-text-secondary' : 'bg-gold-soft text-gold-foreground',
            )}
          >
            {name.charAt(0).toUpperCase()}
          </span>
          <div className="min-w-0 flex-1">
            <p className="line-clamp-2 break-words text-body font-bold leading-tight text-foreground">
              {name}
            </p>
            <CustomerPhone half={offer.customerPhone} whole={offer.customerPhoneFull} name={offer.customerName} />
          </div>
          <div className="flex shrink-0 flex-col items-end gap-1 self-start">
            {offer.code && (
              <span
                className={cn(
                  'rounded-lg border border-dashed px-2 py-0.5 font-mono text-body font-extrabold tracking-wider',
                  offer.status === 'active'
                    ? 'border-primary text-foreground'
                    : 'border-border-strong text-text-secondary',
                )}
              >
                <span className="sr-only">Code </span>
                {offer.code}
              </span>
            )}
            {badge}
            {offer.status === 'redeemed' ? (
              <Badge tone="success">Taken</Badge>
            ) : (
              <Badge tone={expired ? 'neutral' : 'warning'}>
                {expired ? 'Expired' : 'Not taken'}
              </Badge>
            )}
          </div>
        </div>

        <div className="flex-1">
          <p className="break-words text-body font-semibold text-foreground">{offer.title}</p>
          {offer.normalPrice != null && offer.payPrice != null && (
            <p className="text-caption text-text-secondary">
              <s>{rupees(offer.normalPrice)}</s>{' '}
              <b className="text-foreground">
                {offer.payPrice > 0 ? rupees(offer.payPrice) : 'Free'}
              </b>
            </p>
          )}
          <p className="mt-1 text-small text-text-secondary">
            {offer.from && `${offer.from} · `}
            {offer.wonAt && `Got it ${momentText(offer.wonAt)}`}
          </p>
        </div>

        {offer.status === 'redeemed' ? (
          <p className="flex min-h-11 items-center gap-1.5 text-caption font-semibold text-success">
            <CheckCircle2 className="size-4 shrink-0" aria-hidden />
            Taken {offer.takenAt && momentText(offer.takenAt)}
          </p>
        ) : expired ? (
          <div className="space-y-2">
            <p className="flex items-center gap-1.5 text-caption text-text-secondary">
              <Clock className="size-4 shrink-0" aria-hidden />
              Ended {offer.expiresAt && momentText(offer.expiresAt)}
            </p>
            {offer.canGiveLate && onTake && (
              <Button variant="outline" fullWidth onClick={onTake}>
                Give anyway
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-2">
            {offer.expiresAt && (
              <p className="flex items-center gap-1.5 text-caption text-text-secondary">
                <Clock className="size-4 shrink-0" aria-hidden /> {untilLabel(offer.expiresAt)}
              </p>
            )}
            {onTake && (
              <Button fullWidth leftIcon={<CheckCircle2 className="size-4" />} onClick={onTake}>
                Offer taken
              </Button>
            )}
          </div>
        )}
      </Card>
    </motion.li>
  )
}
