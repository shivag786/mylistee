import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Store, Coins, Clock, Star, ReceiptText, PlusCircle, ChefHat } from 'lucide-react'
import { cart } from './cartStore'
import { ROUTES } from '@/constants/routes'
import { mmss, useNow } from '@/features/owner/timer'
import { timeIST } from '@/features/owner/orderStage'
import { cn } from '@/utils/cn'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { ReviewPromptDialog } from '@/features/businesses/components/ReviewPromptDialog'
import { ORDER_STATUS_TONE, type Order, type OrderStatusKey } from '@/features/owner/orderTypes'
import { SERVICE_META, SERVICE_TONE } from './serviceTypes'
import { PaymentBreakdown } from './PaymentBreakdown'
import { OrderInvoiceDialog } from './OrderInvoiceDialog'
import { WaitSuggestions } from './WaitSuggestions'
import { UpiBillState } from './UpiBillState'

const STATUS_LABEL: Record<OrderStatusKey, string> = {
  awaiting_payment: 'Awaiting payment',
  placed: 'Placed',
  confirmed: 'Confirmed',
  paid: 'Paid',
  completed: 'Completed',
  cancelled: 'Cancelled',
}

function formatWhen(iso: string | null): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  })
}

/** "03:57 PM", Indian time. */
function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' })
}

/** The shop's timer, live: a ring that empties as the food gets ready. */
function ReadyTimer({ order }: { order: Order }) {
  const making = order.status === 'confirmed' || order.status === 'paid'
  const ready = order.kitchenStatus === 'ready'
  const now = useNow(making && !ready && Boolean(order.readyBy))
  if (!making) {
    if (order.status === 'placed') {
      return (
        <p className="rounded-xl bg-warning-soft px-3 py-2 text-caption text-foreground">
          Waiting for the shop to accept. You’ll see the timer then.
          {order.pickupAt ? ` You asked to pick up at ${clock(order.pickupAt)}.` : ''}
        </p>
      )
    }
    return null
  }
  if (ready) {
    return (
      <p className="flex items-center gap-2 rounded-xl bg-success-soft px-3 py-2.5 text-body font-bold text-success">
        <ChefHat className="size-5" aria-hidden /> Your order is ready. Show your token at the counter.
      </p>
    )
  }
  if (!order.readyBy) return null
  return (
    <ReadyRing
      left={new Date(order.readyBy).getTime() - now}
      prepMinutes={order.prepMinutes ?? 15}
      readyBy={order.readyBy}
      showCountdown={order.showCountdown !== false}
    />
  )
}

/** The countdown itself: on the order, and in the preview in the shop's settings. */
export function ReadyRing({
  left,
  prepMinutes,
  readyBy,
  showCountdown,
}: {
  /** Milliseconds left; below zero when late. */
  left: number
  prepMinutes: number
  readyBy: string
  showCountdown: boolean
}) {
  const total = Math.max(60_000, prepMinutes * 60_000)
  const pct = Math.min(1, Math.max(0, left / total))
  const late = left < 0
  const r = 34
  const c = 2 * Math.PI * r
  return (
    <div className="flex items-center gap-4 rounded-xl bg-surface-muted p-3">
      {showCountdown ? (
        <svg width="84" height="84" className="shrink-0" viewBox="0 0 84 84" role="img" aria-label={late ? 'Almost ready' : `Ready in ${mmss(left)}`}>
          <circle cx="42" cy="42" r={r} fill="none" strokeWidth="8" className="stroke-border" />
          <circle
            cx="42"
            cy="42"
            r={r}
            fill="none"
            strokeWidth="8"
            strokeLinecap="round"
            strokeDasharray={c}
            strokeDashoffset={c * (1 - pct)}
            transform="rotate(-90 42 42)"
            className="stroke-primary transition-[stroke-dashoffset] duration-1000"
          />
          <text x="42" y="47" textAnchor="middle" className="fill-foreground font-mono text-[15px] font-bold">
            {late ? '00:00' : mmss(left)}
          </text>
        </svg>
      ) : null}
      <div className="min-w-0 text-caption">
        <p className="font-bold text-foreground">{late ? 'Almost ready…' : 'Being made'}</p>
        <p className="text-text-secondary">Ready by {clock(readyBy)}. We’ll tell you when it’s ready.</p>
      </div>
    </div>
  )
}

/** One past order for the customer's order history — details + coins/rewards. */
export function OrderHistoryCard({ order }: { order: Order }) {
  const qc = useQueryClient()
  const navigate = useNavigate()
  const [reviewOpen, setReviewOpen] = useState(false)
  // Still new or being made: the customer can add more to it.
  const canAddMore = (order.status === 'placed' || order.status === 'confirmed') && Boolean(order.businessSlug) && order.upiState !== 'waiting'
  // More food later: each part under its own time, one bill for all.
  const rounds = new Set(order.items.map((i) => i.kotNo ?? 1)).size > 1
  const [billOpen, setBillOpen] = useState(false)
  const tax = order.tax ?? null
  const when = formatWhen(order.createdAt ?? order.placedAt)
  const paid = order.status === 'paid' || order.status === 'completed'
  // Offer a review once the order is paid/completed and the shop isn't reviewed yet.
  const canReview = paid && !order.reviewed && Boolean(order.businessSlug)

  return (
    <Card padding="md" className="min-w-0 space-y-3 overflow-hidden">
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <p className="inline-flex items-center gap-1.5 text-body font-semibold text-foreground">
            <Store className="size-4 shrink-0 text-text-muted" aria-hidden />
            <span className="truncate">{order.businessName ?? 'Order'}</span>
          </p>
          {when && (
            <p className="mt-0.5 inline-flex items-center gap-1 text-small text-text-muted">
              <Clock className="size-3" aria-hidden /> {when}
            </p>
          )}
        </div>
        <div className="flex max-w-[45%] shrink-0 flex-col items-end gap-1">
          <Badge tone={ORDER_STATUS_TONE[order.status]}>{STATUS_LABEL[order.status]}</Badge>
          {(() => {
            const Icon = SERVICE_META[order.serviceType]?.icon
            return (
              <Badge tone={SERVICE_TONE[order.serviceType] ?? 'neutral'} className="gap-1">
                {Icon && <Icon className="size-3" aria-hidden />} {order.serviceLabel}
              </Badge>
            )
          })()}
        </div>
      </div>

      {/* Token — needed at the counter until the order is fulfilled. */}
      {(order.status === 'placed' || order.status === 'confirmed' || order.status === 'paid') && (
        <div className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2">
          <span className="text-caption text-text-muted">Show this token</span>
          <span className="truncate font-mono text-xl font-bold tracking-widest text-foreground">{order.token}</span>
        </div>
      )}

      <ReadyTimer order={order} />

      {canAddMore && <WaitSuggestions order={order} />}

      {canAddMore && (
        <Button
          size="sm"
          variant="outline"
          fullWidth
          className={cn('border-violet-400 text-violet-700 dark:text-violet-300')}
          leftIcon={<PlusCircle className="size-4" />}
          onClick={() => {
            cart.startAddTo({ slug: order.businessSlug!, name: order.businessName ?? 'Shop' }, { id: order.id, token: order.token })
            navigate(ROUTES.businessProfile(order.businessSlug!))
          }}
        >
          Order more on this bill
        </Button>
      )}

      {/* Items */}
      <ul className="space-y-1 border-t border-border pt-2 text-caption">
        {order.items.map((item, i) => (
          <li key={i} className="text-text-secondary">
            {rounds && (i === 0 || (order.items[i - 1].kotNo ?? 1) !== (item.kotNo ?? 1)) && (
              <p className={cn('text-small font-bold text-foreground', i > 0 && 'mt-2 border-t border-dashed border-border pt-2')}>
                {i === 0 ? 'First order' : 'Added'}
                {item.addedAt || (i === 0 && order.placedAt) ? `, ${timeIST(item.addedAt ?? order.placedAt)}` : ''}
              </p>
            )}
            <span className="flex items-baseline justify-between gap-2">
            <span className="min-w-0 truncate">
              <span className="font-medium text-foreground">{item.quantity}×</span> {item.name}
              {item.addons && item.addons.length > 0 && (
                <span className="block truncate text-small text-text-muted">+ {item.addons.join(', ')}</span>
              )}
            </span>
            <span className="shrink-0 tabular-nums">₹{item.lineTotal}</span>
            </span>
          </li>
        ))}
      </ul>

      {/* Totals */}
      <div className="space-y-1 border-t border-border pt-2 text-caption">
        {order.coinsUsed > 0 && (
          <div className="flex justify-between gap-2 text-text-muted">
            <span>Coins used ({order.coinsUsed})</span>
            <span>−₹{order.coinDiscount}</span>
          </div>
        )}
        {tax && tax.serviceCharge > 0 && (
          <div className="flex justify-between gap-2 text-text-muted">
            <span>Service charge ({tax.serviceChargePercent}%)</span>
            <span>₹{tax.serviceCharge}</span>
          </div>
        )}
        {tax && tax.cgst + tax.sgst > 0 && (
          <div className="flex justify-between gap-2 text-text-muted">
            <span className="min-w-0">GST{tax.mode === 'inclusive' ? ' (included)' : ''} · CGST ₹{tax.cgst} + SGST ₹{tax.sgst}</span>
            <span className="shrink-0">₹{tax.total}</span>
          </div>
        )}
        {tax && tax.roundOff !== 0 && (
          <div className="flex justify-between gap-2 text-text-muted">
            <span>Round off</span>
            <span>{tax.roundOff < 0 ? '−' : ''}₹{Math.abs(tax.roundOff)}</span>
          </div>
        )}
        <div className="flex justify-between text-body font-semibold text-foreground">
          {/* "Total", not "Total paid": with an advance, part of it is still owed. */}
          <span>Total</span>
          <span>₹{order.total}</span>
        </div>
      </div>

      <PaymentBreakdown order={order} />
      <UpiBillState order={order} />

      {/* Rewards */}
      {order.coinsEarned > 0 && (
        <div className="flex flex-wrap gap-1.5">
          <Badge tone="premium" className="gap-1">
            <Coins className="size-3" aria-hidden />
            {paid ? `Earned ${order.coinsEarned} coins` : `Earn ${order.coinsEarned} coins when paid`}
          </Badge>
        </div>
      )}

      <Button size="sm" variant="ghost" fullWidth leftIcon={<ReceiptText className="size-4" />} onClick={() => setBillOpen(true)}>
        {order.invoiceNo ? `View tax invoice · ${order.invoiceNo}` : tax ? 'View GST bill' : 'View bill'}
      </Button>
      {billOpen && <OrderInvoiceDialog order={order} open={billOpen} onOpenChange={setBillOpen} />}

      {canReview && (
        <Button
          size="sm"
          variant="outline"
          fullWidth
          leftIcon={<Star className="size-4" />}
          onClick={() => setReviewOpen(true)}
        >
          Rate this shop
        </Button>
      )}
      {order.businessSlug && (
        <ReviewPromptDialog
          open={reviewOpen}
          onOpenChange={setReviewOpen}
          slug={order.businessSlug}
          orderId={order.id}
          businessName={order.businessName ?? 'this shop'}
          onSubmitted={() => void qc.invalidateQueries({ queryKey: ['customer', 'orders'] })}
        />
      )}
    </Card>
  )
}
