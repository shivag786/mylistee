import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { CheckCircle2, Clock, Smartphone, XCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { ROUTES } from '@/constants/routes'
import { formatRupees } from '@/features/wallet/coinMoney'
import type { Order } from '@/features/owner/orderTypes'
import { cn } from '@/utils/cn'

const LOOK = {
  waiting: { icon: Clock, box: 'bg-warning-soft', tint: 'text-warning' },
  received: { icon: CheckCircle2, box: 'bg-success-soft', tint: 'text-success' },
  missing: { icon: XCircle, box: 'bg-destructive-soft', tint: 'text-destructive' },
} as const

/**
 * Paying an open bill by the shop's own UPI, on the customer's order: a button
 * that stays until the bill is closed, and what the shop said about the money.
 */
export function UpiBillState({ order }: { order: Order }) {
  const open = order.status === 'placed' || order.status === 'confirmed'
  const state = open ? (order.upiState ?? null) : null
  const due = order.amountDue ?? order.total
  if (!state && !order.canPayUpi) return null
  const look = state ? LOOK[state] : null
  const asked = formatRupees(order.upiAmount ?? due)
  const shop = order.businessName ?? 'The shop'

  return (
    <motion.div initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} className="space-y-2">
      {state && look && (
        <div className={cn('flex items-start gap-2.5 rounded-xl px-3 py-2.5 text-caption text-foreground', look.box)}>
          <look.icon className={cn('mt-0.5 size-4 shrink-0', look.tint)} aria-hidden />
          <span>
            <b className="block">
              {state === 'waiting'
                ? 'Waiting for the shop to confirm'
                : state === 'received'
                  ? `Paid ${formatRupees(order.upiPaid ?? 0)} by UPI`
                  : `The shop could not find ${asked}`}
            </b>
            <span className="text-text-secondary">
              {state === 'waiting'
                ? `${asked} by UPI. This changes by itself.`
                : state === 'received'
                  ? `${shop} has received your money.`
                  : 'If money left your account, show the payment screen at the counter. Do not pay twice.'}
            </span>
          </span>
        </div>
      )}
      {order.canPayUpi && due > 0 && (
        <>
          <Button asChild size={state === 'waiting' ? 'sm' : 'md'} variant={state === 'waiting' ? 'outline' : 'primary'} fullWidth>
            <Link to={ROUTES.billPay(order.id)} state={{ payNow: true }}>
              <Smartphone className="size-4" aria-hidden />
              {state === 'waiting' ? `Not paid yet? Pay ${formatRupees(due)}` : `Pay ${formatRupees(due)} now`}
            </Link>
          </Button>
          {!state && (
            <p className="text-center text-small text-text-muted">
              {order.serviceType === 'delivery' ? 'Or pay when it arrives.' : 'Or pay cash at the counter.'} This button stays until your bill is closed.
            </p>
          )}
        </>
      )}
    </motion.div>
  )
}
