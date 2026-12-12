import { useState } from 'react'
import { Coins, Check, X, CheckCheck, Utensils, MapPin, Banknote, Smartphone, Phone, Navigation, Pencil, Armchair, UserRound, Combine, Split, MessageSquareText, Wallet } from 'lucide-react'
import { EditOrderDialog } from './EditOrderDialog'
import { MergeBillDialog, SplitBillDialog } from './MergeSplitDialogs'
import { PaymentDialog } from '@/features/pos/PaymentDialog'
import { directionsUrl } from '@/features/orders/delivery/addressLookup'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { type Order, type OrderStatusKey, type PaymentInput, type PaymentMethodKey } from '../orderTypes'
import { SERVICE_META, SERVICE_TONE } from '@/features/orders/serviceTypes'
import { PaymentBreakdown } from '@/features/orders/PaymentBreakdown'
import { PrintOrderButton } from '@/features/pos/PrintOrderButton'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { SendPayMessageButton, WhatsAppStatusChip } from './SendPayMessageButton'
import { FinalBillButton } from './FinalBillButton'
import { STAGE_CLASS, UNPAID_STAGE, isUnpaid, orderStage, since, timeIST, type Stage } from '../orderStage'
import { cn } from '@/utils/cn'

interface OrderCardProps {
  order: Order
  onAction: (id: string, status: Exclude<OrderStatusKey, 'placed'>, paymentMethod?: PaymentMethodKey, payment?: PaymentInput) => void
  busy?: boolean
  /** Other open bills, to merge this one into. */
  openBills?: Order[]
}

/** Owner order card (Phase 7.5) — token, items, totals, and the next action(s). */
export function OrderCard({ order, onAction, busy, openBills = [] }: OrderCardProps) {
  // Only an advance leaves a specific sum to collect; a cash order has no
  // online share, so its due is just the total and the old labels still fit.
  const hasOnlineShare = (order.onlineAmount ?? 0) > 0
  const due = hasOnlineShare ? (order.amountDue ?? null) : null
  const fullyPrepaid = hasOnlineShare && Boolean(order.paidOnline) && (order.amountDue ?? 1) <= 0
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [merging, setMerging] = useState(false)
  const [splitting, setSplitting] = useState(false)
  const editable = order.status === 'placed' || order.status === 'confirmed'
  const dueNow = order.amountDue ?? order.total
  const lineCount = order.items.reduce((s, i) => s + i.quantity, 0)
  const stage = orderStage(order)
  const placedAt = order.placedAt ?? order.createdAt
  const print = usePrintOrder()

  return (
    <Card className="flex h-full flex-col gap-3" padding="md">
      <div className="flex items-start justify-between gap-3">
        <div>
          <p className="text-caption text-text-muted">
            Token
            {placedAt && (
              <span className="ml-1.5 font-semibold text-text-secondary" title="Order time (IST)">
                · {timeIST(placedAt)} · {since(placedAt)}
              </span>
            )}
          </p>
          <p className="flex items-baseline gap-2">
            <span className="font-mono text-2xl font-bold tracking-widest text-foreground">{order.token}</span>
            {order.serial ? (
              <span className="rounded-md bg-secondary px-1.5 py-0.5 text-small font-bold text-secondary-foreground" title="Order number today">
                No. {order.serial}
              </span>
            ) : null}
          </p>
        </div>
        <div className="flex flex-col items-end gap-1">
          <StageTag stage={stage} />
          {stage.tone !== 'new' && stage.tone !== 'paid' && isUnpaid(order) && <StageTag stage={UNPAID_STAGE} small />}
          {(() => {
            const Icon = SERVICE_META[order.serviceType]?.icon ?? Utensils
            return (
              <Badge tone={SERVICE_TONE[order.serviceType] ?? 'neutral'} className="gap-1">
                <Icon className="size-3" aria-hidden /> {order.serviceLabel}
              </Badge>
            )
          })()}
          {order.paymentLabel && (
            <Badge tone={order.paymentMethod === 'online' ? 'info' : 'success'} className="gap-1">
              {order.paymentMethod === 'online' ? <Smartphone className="size-3" aria-hidden /> : <Banknote className="size-3" aria-hidden />}
              {order.paymentLabel}
            </Badge>
          )}
          <p className="text-caption text-text-secondary">{order.customerName ?? 'Customer'}</p>
          {/* Who took it: the waiter or cashier (owner and managers see everyone's). */}
          {order.createdBy && (
            <p className="inline-flex items-center gap-1 text-small font-semibold text-text-secondary">
              <UserRound className="size-3" aria-hidden /> By {order.createdBy}
            </p>
          )}
        </div>
      </div>
      {order.status === 'cancelled' && order.cancelReason && (
        <p className="rounded-lg bg-surface-muted px-2 py-1 text-caption text-text-secondary">{order.cancelReason}</p>
      )}

      {order.tableLabel && (
        <div className="flex items-center gap-2 rounded-xl bg-primary/10 px-3 py-2 text-primary">
          <Armchair className="size-5" aria-hidden />
          <span className="text-body font-extrabold">Table {order.tableLabel}</span>
          <span className="ml-auto truncate text-caption text-text-secondary">{order.customerName ?? ''}</span>
        </div>
      )}

      {order.serviceAddress && (
        <div className="space-y-2 rounded-lg bg-surface-muted p-2">
          <p className="flex items-start gap-1.5 text-caption text-text-secondary">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-text-muted" aria-hidden />
            <span>{order.serviceAddress}</span>
          </p>
          {(order.deliveryPhone || order.deliveryLocation) && (
            <div className="flex flex-wrap gap-2">
              {order.deliveryPhone && (
                <a
                  href={`tel:+91${order.deliveryPhone}`}
                  className="inline-flex items-center gap-1.5 rounded-full bg-surface px-3 py-1.5 text-small font-semibold text-foreground shadow-soft"
                >
                  <Phone className="size-3.5 text-success" aria-hidden /> {order.deliveryPhone}
                </a>
              )}
              {order.deliveryLocation && (
                <a
                  href={directionsUrl(order.deliveryLocation)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-small font-semibold text-primary-foreground shadow-soft"
                >
                  <Navigation className="size-3.5" aria-hidden /> Directions
                </a>
              )}
            </div>
          )}
        </div>
      )}

      <ul className="space-y-1 border-y border-border py-2">
        {order.items.map((item, i) => (
          <li key={i} className="flex items-center justify-between gap-2 text-caption">
            <span className="flex min-w-0 items-center gap-1.5 text-foreground">
              <Utensils className="size-3 shrink-0 text-text-muted" aria-hidden />
              <span className="min-w-0">
                <span className="block truncate">
                  {item.quantity}× {item.name}
                </span>
                {/* The kitchen needs the extras on the ticket. */}
                {item.addons && item.addons.length > 0 && (
                  <span className="block truncate text-small font-medium text-primary">+ {item.addons.join(', ')}</span>
                )}
                {item.note && (
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-warning-soft px-1.5 text-small font-semibold text-warning">
                    <MessageSquareText className="size-3" aria-hidden /> {item.note}
                  </span>
                )}
              </span>
            </span>
            <span className="shrink-0 text-text-secondary">₹{item.lineTotal}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-0.5 text-caption">
        <Row label="Subtotal" value={`₹${order.subtotal}`} />
        {(order.billDiscount ?? 0) > 0 && <Row label="Bill discount" value={`−₹${order.billDiscount}`} muted />}
        {(order.couponDiscount ?? 0) > 0 && (
          <Row label={`Coupon ${order.couponCode ?? ''}`.trim()} value={`−₹${order.couponDiscount}`} muted />
        )}
        {order.coinsUsed > 0 && <Row label={`Coins used (${order.coinsUsed})`} value={`−₹${order.coinDiscount}`} muted />}
        {order.deliveryFee > 0 && <Row label="Delivery fee" value={`₹${order.deliveryFee}`} />}
        <div className="flex items-center justify-between font-semibold text-foreground">
          <span>Total</span>
          <span>₹{order.total}</span>
        </div>
        {/* What the shop keeps once fees are out — never shown to customers. Only the
            gateway's fee on new orders (subscription); older ones may carry a Listee fee. */}
        {order.vendorEarning != null && (
          <p className="flex items-center justify-between text-small text-text-muted">
            <span>
              {(order.platformFee ?? 0) > 0 && `Listee fee ₹${order.platformFee} · `}
              {(order.gatewayFee ?? 0) > 0 ? `Payment fee ₹${order.gatewayFee}` : 'No fee'}
            </span>
            <span className="font-semibold text-success">You get ₹{order.vendorEarning}</span>
          </p>
        )}
        {order.coinsEarned > 0 && (
          <p className="inline-flex items-center gap-1 text-premium-foreground">
            <Coins className="size-3" aria-hidden /> +{order.coinsEarned} coins on payment
          </p>
        )}
      </div>

      <PaymentBreakdown order={order} />

      {order.note && <p className="rounded-lg bg-surface-muted p-2 text-caption text-text-secondary">“{order.note}”</p>}

      <div className="mt-auto flex flex-wrap gap-2 pt-1">
        {order.status === 'placed' && (
          <div className="flex w-full gap-2">
            <Button
              size="md"
              variant="success"
              className="flex-[2] text-body font-extrabold"
              leftIcon={<Check className="size-5" />}
              onClick={() => onAction(order.id, 'confirmed')}
              disabled={busy}
            >
              Accept
            </Button>
            <Button
              size="md"
              variant="danger"
              className="flex-1"
              leftIcon={<X className="size-4" />}
              onClick={() => onAction(order.id, 'cancelled')}
              disabled={busy}
            >
              Reject
            </Button>
          </div>
        )}
        {order.status === 'confirmed' && fullyPrepaid && (
          // Nothing to collect: the money already landed online. Asking "cash or
          // online?" here would invite a wrong answer on a question that is settled.
          <Button size="sm" variant="success" leftIcon={<CheckCheck className="size-4" />} onClick={() => onAction(order.id, 'paid', 'online')} disabled={busy}>
            Paid online
          </Button>
        )}
        {order.status === 'confirmed' && !fullyPrepaid && (
          // One compact button: cash, UPI (with its QR), card, khata or split all
          // live in the dialog, so the card stays about the food, not the till.
          <>
            <Button size="sm" variant="success" leftIcon={<Wallet className="size-4" />} onClick={() => setPaying(true)} disabled={busy}>
              Collect ₹{due ?? dueNow}
            </Button>
            <FinalBillButton order={order} />
            <SendPayMessageButton order={order} />
            <Button size="sm" variant="ghost" className="text-destructive" leftIcon={<X className="size-4" />} onClick={() => onAction(order.id, 'cancelled')} disabled={busy}>
              Cancel
            </Button>
          </>
        )}
        {order.status === 'paid' && (
          <Button size="sm" leftIcon={<CheckCheck className="size-4" />} onClick={() => onAction(order.id, 'completed')} disabled={busy}>
            Complete
          </Button>
        )}
        {editable && (
          <Button size="sm" variant="outline" leftIcon={<Pencil className="size-4" />} onClick={() => setEditing(true)} disabled={busy}>
            Edit order
          </Button>
        )}
        {order.status === 'confirmed' && !order.paidOnline && openBills.length > 0 && (
          <Button size="sm" variant="outline" leftIcon={<Combine className="size-4" />} onClick={() => setMerging(true)} disabled={busy}>
            Merge
          </Button>
        )}
        {order.status === 'confirmed' && !order.paidOnline && lineCount > 1 && (
          <Button size="sm" variant="outline" leftIcon={<Split className="size-4" />} onClick={() => setSplitting(true)} disabled={busy}>
            Split bill
          </Button>
        )}
        {order.status !== 'confirmed' && order.status !== 'placed' && <SendPayMessageButton order={order} />}
        {order.status !== 'cancelled' && <PrintOrderButton order={order} />}
      </div>
      {order.whatsapp && (
        <p className="-mt-1 flex flex-wrap items-center gap-1.5 text-small text-text-muted">
          <WhatsAppStatusChip whatsapp={order.whatsapp} />
          {order.whatsapp.status === 'failed' && order.whatsapp.error && <span className="text-destructive">{order.whatsapp.error}</span>}
        </p>
      )}
      {editing && <EditOrderDialog order={order} onClose={() => setEditing(false)} />}
      <PaymentDialog
        open={paying}
        amount={dueNow}
        busy={busy}
        phone={order.deliveryPhone}
        name={order.customerName}
        billRef={order.invoiceNo ?? order.token}
        printable
        onClose={() => setPaying(false)}
        onConfirm={(payment, andPrint) => {
          onAction(order.id, 'paid', undefined, payment)
          setPaying(false)
          // "Save & print": the paid bill, without the pay-by-UPI QR.
          if (andPrint) void print({ ...order, status: 'paid', amountDue: 0, paidAt: new Date().toISOString() }, 'bill')
        }}
      />
      {merging && <MergeBillDialog order={order} openBills={openBills} onClose={() => setMerging(false)} />}
      {splitting && <SplitBillDialog order={order} onClose={() => setSplitting(false)} />}
    </Card>
  )
}

/** The order's stage as a solid tag: New, In kitchen, Cooking, Ready, Paid. */
function StageTag({ stage, small }: { stage: Stage; small?: boolean }) {
  const Icon = stage.icon
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full font-bold uppercase tracking-wide',
        small ? 'px-2 py-0.5 text-[11px]' : 'px-3 py-1 text-caption',
        STAGE_CLASS[stage.tone],
      )}
    >
      <Icon className={small ? 'size-3' : 'size-3.5'} aria-hidden /> {stage.label}
    </span>
  )
}

function Row({ label, value, muted }: { label: string; value: string; muted?: boolean }) {
  return (
    <div className={`flex items-center justify-between ${muted ? 'text-text-muted' : 'text-text-secondary'}`}>
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
