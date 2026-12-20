import { useState } from 'react'
import {
  Coins,
  X,
  CheckCheck,
  Utensils,
  MapPin,
  Banknote,
  Smartphone,
  Phone,
  Navigation,
  Pencil,
  Armchair,
  UserRound,
  Combine,
  Split,
  MessageSquareText,
  Wallet,
  MoreHorizontal,
  Clock,
} from 'lucide-react'
import { EditOrderDialog } from './EditOrderDialog'
import { CancelOrderDialog } from './CancelOrderDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MergeBillDialog, SplitBillDialog } from './MergeSplitDialogs'
import { PaymentDialog } from '@/features/pos/PaymentDialog'
import { directionsUrl } from '@/features/orders/delivery/addressLookup'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import {
  type Order,
  type OrderStatusKey,
  type PaymentInput,
  type PaymentMethodKey,
} from '../orderTypes'
import { SERVICE_META, SERVICE_TONE } from '@/features/orders/serviceTypes'
import { PaymentBreakdown } from '@/features/orders/PaymentBreakdown'
import { PrintOrderButton } from '@/features/pos/PrintOrderButton'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { SendPayMessageButton, WhatsAppStatusChip } from './SendPayMessageButton'
import { FinalBillButton } from './FinalBillButton'
import { AcceptWithTimer, AddedItems, TimerPanel } from './OrderTimer'
import {
  STAGE_CLASS,
  UNPAID_STAGE,
  isUnpaid,
  orderStage,
  since,
  timeIST,
  type Stage,
} from '../orderStage'
import { cn } from '@/utils/cn'

interface OrderCardProps {
  order: Order
  onAction: (
    id: string,
    status: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
    reason?: string,
    prepMinutes?: number,
  ) => void
  busy?: boolean
  /** Other open bills, to merge this one into. */
  openBills?: Order[]
  /** The shop's usual making time, pre-picked when accepting. */
  prepDefault?: number
  /** Ring once when an order runs late. */
  lateRing?: boolean
  /** Show the making-time timer (Settings → Tables & service). Off: short cards. */
  shopTimer?: boolean
}

/** Owner order card (Phase 7.5) — token, items, totals, and the next action(s). */
export function OrderCard({ order, onAction, busy, openBills = [], prepDefault = 15, lateRing = true, shopTimer = false }: OrderCardProps) {
  // Only an advance leaves a specific sum to collect; a cash order has no
  // online share, so its due is just the total and the old labels still fit.
  const hasOnlineShare = (order.onlineAmount ?? 0) > 0
  const due = hasOnlineShare ? (order.amountDue ?? null) : null
  const fullyPrepaid = hasOnlineShare && Boolean(order.paidOnline) && (order.amountDue ?? 1) <= 0
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [merging, setMerging] = useState(false)
  const [splitting, setSplitting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const editable = order.status === 'placed' || order.status === 'confirmed'
  const dueNow = order.amountDue ?? order.total
  const lineCount = order.items.reduce((s, i) => s + i.quantity, 0)
  const stage = orderStage(order)
  const placedAt = order.placedAt ?? order.createdAt
  const print = usePrintOrder()
  const mergeable = order.status === 'confirmed' && !order.paidOnline && openBills.length > 0
  const splittable = order.status === 'confirmed' && !order.paidOnline && lineCount > 1
  const cancellable = order.status === 'confirmed'
  const billFirst = order.serviceType === 'dine_in'
  const billPrinted = Boolean(order.billPrintedAt)
  // Lines grouped by KOT (1, 2, 3…) once more food went in; cancelled food stays, struck out.
  const kots = [...new Set(order.items.map((i) => i.kotNo ?? 1))].sort((a, b) => a - b)
  const cancelled = order.cancelledItems ?? []
  const grouped = kots.length > 1 || cancelled.length > 0

  return (
    <Card className="flex h-full flex-col gap-2.5" padding="md">
      <div className="space-y-1.5">
        <div className="flex items-center justify-between gap-2">
          <p className="flex min-w-0 items-baseline gap-2">
            <span className="font-mono text-xl font-bold tracking-wider text-foreground">
              #{order.token}
            </span>
            {order.serial ? (
              <span
                className="rounded-md bg-secondary px-1.5 py-0.5 text-small font-bold text-secondary-foreground"
                title="Order number today"
              >
                No. {order.serial}
              </span>
            ) : null}
          </p>
          <StageTag stage={stage} />
        </div>
        <div className="flex flex-wrap items-center gap-1.5">
          {(() => {
            const Icon = SERVICE_META[order.serviceType]?.icon ?? Utensils
            return (
              <Badge
                tone={SERVICE_TONE[order.serviceType] ?? 'neutral'}
                size="sm"
                className="gap-1"
              >
                <Icon className="size-3" aria-hidden /> {order.serviceLabel}
              </Badge>
            )
          })()}
          {order.paymentLabel ? (
            <Badge
              tone={order.paymentMethod === 'online' ? 'info' : 'success'}
              size="sm"
              className="gap-1"
            >
              {order.paymentMethod === 'online' ? (
                <Smartphone className="size-3" aria-hidden />
              ) : (
                <Banknote className="size-3" aria-hidden />
              )}
              {order.paymentLabel}
            </Badge>
          ) : (
            stage.tone !== 'new' &&
            stage.tone !== 'paid' &&
            isUnpaid(order) && <StageTag stage={UNPAID_STAGE} small />
          )}
          {placedAt && (
            <span
              className="ml-auto inline-flex items-center gap-1 text-small font-medium text-text-secondary"
              title="Order time (IST)"
            >
              <Clock className="size-3" aria-hidden /> {timeIST(placedAt)} · {since(placedAt)}
            </span>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-x-2 text-caption text-text-secondary">
          <span className="font-semibold text-foreground">{order.customerName ?? 'Customer'}</span>
          {/* Who took it: the waiter or cashier (owner and managers see everyone's). */}
          {order.createdBy && (
            <span className="inline-flex items-center gap-1 text-small">
              <UserRound className="size-3" aria-hidden /> by {order.createdBy}
            </span>
          )}
        </p>
      </div>
      {order.status === 'cancelled' && order.cancelReason && (
        <p className="rounded-lg bg-surface-muted px-2 py-1 text-caption text-text-secondary">
          {order.cancelReason}
        </p>
      )}

      {order.tableLabel && (
        <div className="flex flex-wrap items-center gap-2 rounded-xl bg-primary/10 px-3 py-1.5 text-primary">
          <Armchair className="size-4" aria-hidden />
          <span className="text-caption font-extrabold">Table {order.tableLabel}</span>
          {order.tableTag && (
            <span className="rounded bg-surface px-1.5 text-small font-bold text-text-secondary">{order.tableTag}</span>
          )}
          {(order.kotCount ?? 1) > 1 && (
            <span className="text-small font-bold text-text-secondary">{order.kotCount} KOTs</span>
          )}
          {billPrinted && order.status === 'confirmed' && (
            <span className="ml-auto rounded-full bg-emerald-100 px-2 py-0.5 text-small font-extrabold text-emerald-700">
              ✓ Bill printed
            </span>
          )}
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
          <li key={i} className="space-y-1">
          {grouped && (i === 0 || (order.items[i - 1].kotNo ?? 1) !== (item.kotNo ?? 1)) && (
            <p className="pt-1 text-[11px] font-bold uppercase tracking-wide text-text-muted first:pt-0">
              KOT {item.kotNo ?? 1}
            </p>
          )}
          <div className="flex items-center justify-between gap-2 text-caption">
            <span className="flex min-w-0 items-center gap-1.5 text-foreground">
              <Utensils className="size-3 shrink-0 text-text-muted" aria-hidden />
              <span className="min-w-0">
                <span className="block break-words">
                  {item.quantity}× {item.name}
                </span>
                {/* The kitchen needs the extras on the ticket. */}
                {item.addons && item.addons.length > 0 && (
                  <span className="block truncate text-small font-medium text-primary">
                    + {item.addons.join(', ')}
                  </span>
                )}
                {item.note && (
                  <span className="mt-0.5 inline-flex items-center gap-1 rounded-full bg-warning-soft px-1.5 text-small font-semibold text-warning">
                    <MessageSquareText className="size-3" aria-hidden /> {item.note}
                  </span>
                )}
              </span>
            </span>
            <span className="shrink-0 text-text-secondary">₹{item.lineTotal}</span>
          </div>
          </li>
        ))}
        {cancelled.map((c, n) => (
          <li key={`x${n}`} className="flex items-center justify-between gap-2 text-caption text-red-600" title={c.reason ?? undefined}>
            <span className="min-w-0 break-words line-through">
              {c.quantity}× {c.name}
            </span>
            <span className="shrink-0 text-small font-semibold">cancelled · KOT {c.kotNo}</span>
          </li>
        ))}
      </ul>

      <div className="space-y-0.5 text-caption">
        <Row label="Subtotal" value={`₹${order.subtotal}`} />
        {(order.billDiscount ?? 0) > 0 && (
          <Row label="Bill discount" value={`−₹${order.billDiscount}`} muted />
        )}
        {(order.couponDiscount ?? 0) > 0 && (
          <Row
            label={`Coupon ${order.couponCode ?? ''}`.trim()}
            value={`−₹${order.couponDiscount}`}
            muted
          />
        )}
        {order.coinsUsed > 0 && (
          <Row label={`Coins used (${order.coinsUsed})`} value={`−₹${order.coinDiscount}`} muted />
        )}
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

      {order.note && (
        <p className="rounded-lg bg-surface-muted p-2 text-caption text-text-secondary">
          “{order.note}”
        </p>
      )}

      <AddedItems order={order} />

      <div className="mt-auto space-y-2 pt-1">
        {/* The one thing to do next, full width. */}
        {order.status === 'placed' && (
          <AcceptWithTimer
            order={order}
            defaultMinutes={prepDefault}
            showMinutes={shopTimer}
            busy={busy}
            onAccept={(minutes) => onAction(order.id, 'confirmed', undefined, undefined, undefined, minutes)}
            onReject={() => setCancelling(true)}
          />
        )}
        <TimerPanel order={order} lateRing={lateRing} compact={!shopTimer} />
        {order.status === 'confirmed' && fullyPrepaid && (
          // Nothing to collect: the money already landed online.
          <Button
            size="md"
            fullWidth
            variant="success"
            leftIcon={<CheckCheck className="size-4" />}
            onClick={() => onAction(order.id, 'paid', 'online')}
            disabled={busy}
          >
            Paid online
          </Button>
        )}
        {order.status === 'confirmed' && !fullyPrepaid && (
          // Dine-in: the table asks for the bill first, so Final bill leads
          // (it ends with Collect). Collect is never locked: money is taken
          // whenever the customer pays. Cash, UPI, card, khata or split all
          // live in the payment box.
          <div className="flex gap-2">
            {billFirst && <FinalBillButton order={order} size="md" main={!billPrinted} className="flex-1" />}
            <Button
              size="md"
              variant={billFirst && !billPrinted ? 'outline' : 'success'}
              className={cn('flex-1 font-extrabold', billFirst && !billPrinted && 'border-success/50 text-success')}
              leftIcon={<Wallet className="size-4" />}
              onClick={() => setPaying(true)}
              disabled={busy}
            >
              Collect ₹{due ?? dueNow}
            </Button>
          </div>
        )}
        {order.status === 'paid' && (
          <Button
            size="md"
            fullWidth
            leftIcon={<CheckCheck className="size-4" />}
            onClick={() => onAction(order.id, 'completed')}
            disabled={busy}
          >
            Complete
          </Button>
        )}

        {/* Everything else, in even rows; rarely used ones under More. */}
        <div className="flex items-start gap-2">
          <div className="grid flex-1 grid-cols-[repeat(auto-fit,minmax(5.75rem,1fr))] gap-2">
            {editable && (
              <Button
                size="sm"
                variant="outline"
                className="w-full"
                leftIcon={<Pencil className="size-4" />}
                onClick={() => setEditing(true)}
                disabled={busy}
              >
                Edit
              </Button>
            )}
            {order.status === 'confirmed' && !fullyPrepaid && !billFirst && (
              <FinalBillButton order={order} className="w-full" />
            )}
            {order.status !== 'cancelled' && (
              <PrintOrderButton order={order} variant="outline" className="w-full" />
            )}
            {order.status !== 'placed' && <SendPayMessageButton order={order} className="w-full" />}
          </div>
          {(mergeable || splittable || cancellable) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-10 shrink-0 px-0"
                  aria-label="More: merge, split, cancel"
                  title="Merge, split or cancel"
                  disabled={busy}
                >
                  <MoreHorizontal className="size-4" />
                </Button>
              </DropdownMenuTrigger>
              <DropdownMenuContent align="end" className="min-w-44">
                {mergeable && (
                  <DropdownMenuItem onSelect={() => later(() => setMerging(true))}>
                    <Combine className="size-4" /> Merge with another bill
                  </DropdownMenuItem>
                )}
                {splittable && (
                  <DropdownMenuItem onSelect={() => later(() => setSplitting(true))}>
                    <Split className="size-4" /> Split bill
                  </DropdownMenuItem>
                )}
                {cancellable && (mergeable || splittable) && <DropdownMenuSeparator />}
                {cancellable && (
                  <DropdownMenuItem variant="destructive" onSelect={() => later(() => setCancelling(true))}>
                    <X className="size-4" /> Cancel order
                  </DropdownMenuItem>
                )}
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {order.whatsapp && (
        <p className="-mt-1 flex flex-wrap items-center gap-1.5 text-small text-text-muted">
          <WhatsAppStatusChip whatsapp={order.whatsapp} />
          {order.whatsapp.status === 'failed' && order.whatsapp.error && (
            <span className="text-destructive">{order.whatsapp.error}</span>
          )}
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
          if (andPrint)
            void print(
              { ...order, status: 'paid', amountDue: 0, paidAt: new Date().toISOString() },
              'bill',
            )
        }}
      />
      {merging && (
        <MergeBillDialog order={order} openBills={openBills} onClose={() => setMerging(false)} />
      )}
      {splitting && <SplitBillDialog order={order} onClose={() => setSplitting(false)} />}
      <CancelOrderDialog
        order={order}
        open={cancelling}
        busy={busy}
        onClose={() => setCancelling(false)}
        onConfirm={(reason) => {
          onAction(order.id, 'cancelled', undefined, undefined, reason)
          setCancelling(false)
        }}
      />
    </Card>
  )
}

/** Opens a dialog once the menu has closed, so the menu closing doesn't close it too. */
const later = (fn: () => void) => setTimeout(fn, 0)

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
    <div
      className={`flex items-center justify-between ${muted ? 'text-text-muted' : 'text-text-secondary'}`}
    >
      <span>{label}</span>
      <span>{value}</span>
    </div>
  )
}
