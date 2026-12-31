import { useState, type ReactNode } from 'react'
import {
  Coins,
  X,
  CheckCheck,
  Utensils,
  MapPin,
  Banknote,
  Smartphone,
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
  ChevronDown,
  Printer,
  BellRing,
} from 'lucide-react'
import { useKitchenStatus } from '../hooks/useOrders'
import { toast } from '@/utils/toast'
import { EditOrderDialog } from './EditOrderDialog'
import { CancelOrderDialog } from './CancelOrderDialog'
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from '@/components/ui/dropdown-menu'
import { MergeBillDialog, SplitBillDialog } from './MergeSplitDialogs'
import { PaymentDialog } from '@/features/pos/PaymentDialog'
import { directionsUrl } from '@/features/orders/delivery/addressLookup'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import {
  type Order,
  type OrderStatusKey,
  type PaymentInput,
  type PaymentMethodKey,
} from '../orderTypes'
import { useUpiAuto } from '../hooks/useUpiAuto'
import { UpiCheck } from './UpiChecks'
import { SERVICE_META } from '@/features/orders/serviceTypes'
import { PaymentBreakdown } from '@/features/orders/PaymentBreakdown'
import { PrintOrderButton } from '@/features/pos/PrintOrderButton'
import { usePrintOrder, usePrintPaid } from '@/features/pos/usePrintOrder'
import { SendPayMessageButton, WhatsAppStatusChip } from './SendPayMessageButton'
import { FinalBillButton } from './FinalBillButton'
import { CustomerPhone } from './CustomerPhone'
import { AcceptWithTimer, AddedItems, TimerPanel } from './OrderTimer'
import {
  CHANNEL_META,
  STAGE_CLASS,
  dayIST,
  pickupLane,
  isUnpaid,
  unpaidLabel,
  lastDigits,
  orderPhone,
  orderStage,
  since,
  timeIST,
  type Stage,
} from '../orderStage'
import { useAccess } from '@/features/owner/staffAccess'
import { payoutDetail } from '@/features/payouts/payoutService'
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
  /** Start with every line and the bill breakdown open. */
  defaultOpen?: boolean
  /** Inside a list row: no card shadow. */
  flat?: boolean
  /**
   * Phone queue: a short card (token, mobile, table or pickup, time, a few
   * items, total) with only the next step; tap it for everything, and the next
   * step then stays at the bottom of the screen while the details scroll.
   */
  compact?: boolean
  /**
   * The pickup board: a "Ready" step while the food is made, a "KOT" button
   * (the ticket prints only when tapped) and "Handed over" to finish.
   */
  flow?: 'pickup'
}

/** Owner order card (Phase 7.5) — token, items, totals, and the next action(s). */
export function OrderCard({
  order,
  onAction,
  busy,
  openBills = [],
  prepDefault = 15,
  lateRing = true,
  shopTimer = false,
  defaultOpen = false,
  flat = false,
  compact = false,
  flow,
}: OrderCardProps) {
  const [expanded, setExpanded] = useState(false)
  if (compact && !expanded) {
    return (
      <CompactOrderCard order={order} onOpen={() => setExpanded(true)} hideService={flow === 'pickup'}>
        <MainAction order={order} onAction={onAction} busy={busy} prepDefault={prepDefault} shopTimer={shopTimer} lateRing={lateRing} flow={flow} />
      </CompactOrderCard>
    )
  }
  return (
    <FullOrderCard
      order={order}
      onAction={onAction}
      busy={busy}
      openBills={openBills}
      prepDefault={prepDefault}
      lateRing={lateRing}
      shopTimer={shopTimer}
      defaultOpen={defaultOpen || compact}
      flat={flat}
      onCollapse={compact ? () => setExpanded(false) : undefined}
    />
  )
}

/** The amount left to collect and the main buttons' state, shared by both card sizes. */
function moneyState(order: Order) {
  // The shop's own UPI: what it said it received comes off what is due.
  const byUpi = (order.upiPaid ?? 0) > 0
  // Only an advance leaves a specific sum to collect; a cash order has no
  // online share, so its due is just the total and the old labels still fit.
  const hasOnlineShare = (order.onlineAmount ?? 0) > 0
  return {
    due: hasOnlineShare ? (order.amountDue ?? null) : null,
    fullyPrepaid: (byUpi || (hasOnlineShare && Boolean(order.paidOnline))) && (order.amountDue ?? 1) <= 0,
    byUpi,
    dueNow: order.amountDue ?? order.total,
    billFirst: order.serviceType === 'dine_in',
    billPrinted: Boolean(order.billPrintedAt),
  }
}

/**
 * The one thing to do next, full width: accept, final bill / collect,
 * paid online, or complete. Collect opens the payment box itself. `panel`: the
 * pickup screen side panel's one big button, without the KOT button. While a
 * pickup is being made that is "Ready & collect": the customer is told, and the
 * payment box opens in the same tap.
 */
export function MainAction({
  order,
  onAction,
  busy,
  prepDefault = 15,
  shopTimer = false,
  lateRing = true,
  flow,
  panel = false,
}: Pick<OrderCardProps, 'order' | 'onAction' | 'busy' | 'prepDefault' | 'shopTimer' | 'lateRing' | 'flow'> & { panel?: boolean }) {
  const { due, fullyPrepaid, byUpi, dueNow, billFirst, billPrinted } = moneyState(order)
  const print = usePrintOrder()
  const printPaid = usePrintPaid()
  const kitchen = useKitchenStatus()
  const { guard } = useAccess()
  const [paying, setPaying] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const pickup = flow === 'pickup'
  // Pickup board: while the food is made, the next step is "Ready" (the customer is told).
  const making = pickup && pickupLane(order) === 'making' && (order.status === 'confirmed' || order.status === 'paid')
  const kotButton = pickup && !panel && (order.status === 'confirmed' || order.status === 'paid') && (
    <Button
      size="sm"
      variant="outline"
      className="h-10 shrink-0 px-3 font-bold"
      leftIcon={<Printer className="size-4" />}
      onClick={() => void print(order, 'kot')}
      title="Print the kitchen ticket"
    >
      KOT
    </Button>
  )
  const payBox = (
    <PaymentDialog
      open={paying}
      amount={dueNow}
      busy={busy || kitchen.isPending}
      phone={order.deliveryPhone}
      name={order.customerName}
      billRef={order.invoiceNo ?? order.token}
      onClose={() => setPaying(false)}
      onConfirm={(payment) => {
        onAction(order.id, 'paid', undefined, payment)
        setPaying(false)
        printPaid(order)
      }}
    />
  )
  const toCollect = order.status === 'confirmed' && !fullyPrepaid
  const upiAuto = useUpiAuto(order)
  if (making)
    return (
      <>
        <UpiCheck order={order} />
        <div className="flex gap-2">
          {kotButton}
          <Button
            size="sm"
            variant={toCollect ? 'success' : 'primary'}
            className={cn('h-10 flex-1 font-extrabold', panel && 'h-12 text-body')}
            leftIcon={<BellRing className="size-4" />}
            disabled={busy || kitchen.isPending}
            onClick={() => {
              // Not here yet? Close the box: the order waits under Ready, still to collect.
              if (toCollect) guard('settle_bills', () => setPaying(true))
              kitchen.mutate(
                { id: order.id, status: 'ready' },
                {
                  onSuccess: () => toast.success(`#${order.token} is ready. The customer has been told.`),
                  onError: (err) => toast.error(err instanceof Error ? err.message : 'Could not mark it ready.'),
                },
              )
            }}
          >
            {toCollect ? `Ready & collect ₹${due ?? dueNow}` : 'Mark ready'}
          </Button>
        </div>
        {payBox}
      </>
    )
  return (
    <>
      {order.status === 'placed' && (
        <AcceptWithTimer
          order={order}
          defaultMinutes={prepDefault}
          showMinutes={shopTimer}
          busy={busy}
          onAccept={(minutes) => onAction(order.id, 'confirmed', undefined, undefined, undefined, minutes)}
          onReject={() => guard('cancel_orders', () => setCancelling(true))}
        />
      )}
      <UpiCheck order={order} />
      {order.status === 'confirmed' && upiAuto && (
        <Button size="sm" fullWidth variant="success" className="h-10 font-extrabold" leftIcon={<CheckCheck className="size-4" />} onClick={() => guard('settle_bills', () => onAction(order.id, 'paid', 'upi'))} disabled={busy}>
          Complete · ₹{dueNow} by UPI
        </Button>
      )}
      <TimerPanel order={order} lateRing={lateRing} compact />
      {order.status === 'confirmed' && fullyPrepaid && (
        <Button size="sm" fullWidth variant="success" leftIcon={<CheckCheck className="size-4" />} onClick={() => onAction(order.id, 'paid', byUpi ? 'upi' : 'online')} disabled={busy}>
          {byUpi ? 'Paid by UPI · Complete' : 'Paid online'}
        </Button>
      )}
      {order.status === 'confirmed' && !fullyPrepaid && (
        <div className="flex gap-2">
          {kotButton}
          {billFirst && !billPrinted ? (
            <FinalBillButton order={order} main className="h-10 flex-1" />
          ) : (
            <Button size="sm" variant={upiAuto ? 'outline' : 'success'} className={cn('h-10 flex-1 font-extrabold', panel && 'h-12 text-body')} leftIcon={<Wallet className="size-4" />} onClick={() => guard('settle_bills', () => setPaying(true))} disabled={busy}>
              Collect ₹{due ?? dueNow}{panel && pickupLane(order) === 'ready' ? ' & hand over' : ''}
            </Button>
          )}
        </div>
      )}
      {order.status === 'paid' && (
        <Button size="sm" fullWidth className={cn(panel && 'h-12 text-body')} leftIcon={<CheckCheck className="size-4" />} onClick={() => onAction(order.id, 'completed')} disabled={busy}>
          {pickup ? 'Handed over' : 'Complete'}
        </Button>
      )}
      {payBox}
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
    </>
  )
}

/** The short phone card: who, where, when, a taste of the items, the total, and the next step. */
function CompactOrderCard({
  order,
  onOpen,
  hideService = false,
  children,
}: {
  order: Order
  onOpen: () => void
  /** On a board of one service (the pickup board) its tag says nothing new. */
  hideService?: boolean
  children: ReactNode
}) {
  const stage = orderStage(order)
  const placedAt = order.placedAt ?? order.createdAt
  const count = order.items.reduce((s, i) => s + i.quantity, 0)
  const shown = order.items.slice(0, 2)
  const rest = order.items.length - shown.length
  const phone = orderPhone(order)
  const Icon = SERVICE_META[order.serviceType]?.icon ?? Utensils
  return (
    <Card className="flex flex-col gap-2 overflow-hidden" padding="none">
      {/* The whole top opens the order; only the number's eye and call buttons sit on top. */}
      <div className="relative">
        <button
          type="button"
          onClick={onOpen}
          className="absolute inset-0 rounded-t-xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
          aria-label={`Order #${order.token}: show details`}
        />
        <div className="pointer-events-none relative space-y-1 px-3.5 pt-3 text-left">
          <span className="flex flex-wrap items-center gap-x-2 gap-y-1">
            <span className="font-mono text-lg font-bold tracking-wide text-foreground">#{order.token}</span>
            {hideService && !order.tableLabel ? null : order.tableLabel ? (
              <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 text-small font-extrabold text-primary">
                <Armchair className="size-3" aria-hidden /> {order.tableLabel}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded bg-secondary px-1.5 text-small font-extrabold uppercase text-secondary-foreground">
                <Icon className="size-3" aria-hidden /> {order.serviceLabel}
              </span>
            )}
            <ChannelTag order={order} />
            <span className="ml-auto">
              <StageTag stage={stage} small />
            </span>
          </span>
          {placedAt && (
            <span className="flex items-center gap-1 text-small text-text-muted">
              <Clock className="size-3" aria-hidden /> {dayIST(placedAt)}, {timeIST(placedAt)}
              {order.status !== 'completed' && order.status !== 'cancelled' && <span className="font-semibold text-text-secondary">· {since(placedAt)} ago</span>}
            </span>
          )}
          {phone && (
            <span className="pointer-events-auto flex w-fit max-w-full">
              <CustomerPhone half={lastDigits(phone)} whole={phone} name={order.customerName} />
            </span>
          )}
          <span className="flex items-end justify-between gap-3 border-t border-dashed border-border pt-1.5">
            <span className="min-w-0 text-caption text-foreground">
              <span className="line-clamp-1">{shown.map((i) => `${i.quantity}× ${i.name}`).join(', ')}</span>
              <span className="text-small font-semibold text-primary">
                {rest > 0 ? `+${rest} more · ` : ''}
                {count} {count === 1 ? 'item' : 'items'} · details
                <ChevronDown className="ml-0.5 inline size-3" aria-hidden />
              </span>
            </span>
            <span className="shrink-0 text-lg font-extrabold tabular-nums text-foreground">₹{order.total}</span>
          </span>
        </div>
      </div>
      <div className="px-3.5">
        <AddedItems order={order} />
      </div>
      <div className="space-y-2 px-3.5 pb-3">{children}</div>
    </Card>
  )
}

/** The whole order: every line, the money, and every action. */
function FullOrderCard({
  order,
  onAction,
  busy,
  openBills = [],
  prepDefault = 15,
  lateRing = true,
  shopTimer = false,
  defaultOpen = false,
  flat = false,
  onCollapse,
}: Omit<OrderCardProps, 'compact'> & { onCollapse?: () => void }) {
  const { due, fullyPrepaid, dueNow, billFirst, billPrinted } = moneyState(order)
  const [editing, setEditing] = useState(false)
  const [paying, setPaying] = useState(false)
  const [merging, setMerging] = useState(false)
  const [splitting, setSplitting] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const [open, setOpen] = useState(defaultOpen)
  const editable = order.status === 'placed' || order.status === 'confirmed'
  const lineCount = order.items.reduce((s, i) => s + i.quantity, 0)
  const stage = orderStage(order)
  const placedAt = order.placedAt ?? order.createdAt
  const phone = orderPhone(order)
  const printPaid = usePrintPaid()
  const upiMoney = order.upiState === 'waiting' || (order.upiPaid ?? 0) > 0
  const mergeable = order.status === 'confirmed' && !order.paidOnline && !upiMoney && openBills.length > 0
  const splittable = order.status === 'confirmed' && !order.paidOnline && !upiMoney && lineCount > 1
  const { can, guard } = useAccess()
  const cancellable = can('cancel_orders') && order.status === 'confirmed'
  // Lines grouped by KOT (1, 2, 3…) once more food went in; cancelled food stays, struck out.
  const kots = [...new Set(order.items.map((i) => i.kotNo ?? 1))].sort((a, b) => a - b)
  const cancelled = order.cancelledItems ?? []
  const grouped = kots.length > 1 || cancelled.length > 0

  const Icon = SERVICE_META[order.serviceType]?.icon ?? Utensils
  const discount = (order.billDiscount ?? 0) + (order.couponDiscount ?? 0) + (order.coinDiscount ?? 0)
  // Few lines on the card; the rest, KOT groups and the money breakdown open on tap.
  const PREVIEW = 3
  const showAll = open || order.items.length <= PREVIEW + 1
  const items = showAll ? order.items : order.items.slice(0, PREVIEW)

  return (
    <Card className={cn('flex h-full flex-col gap-2', flat && 'shadow-none ring-0')} padding="none">
      <div className="space-y-1 px-3.5 pt-3">
        <div className="flex items-center gap-2">
          <span className="font-mono text-lg font-bold tracking-wide text-foreground">#{order.token}</span>
          {order.serial ? (
            <span className="rounded bg-secondary px-1.5 text-small font-bold text-secondary-foreground" title="Order number today">
              No. {order.serial}
            </span>
          ) : null}
          {order.tableLabel && (
            <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 text-small font-extrabold text-primary">
              <Armchair className="size-3" aria-hidden /> {order.tableLabel}
              {order.tableTag && <span className="font-semibold text-text-secondary">· {order.tableTag}</span>}
            </span>
          )}
          <ChannelTag order={order} />
          <span className="ml-auto">
            <StageTag stage={stage} small />
          </span>
          {onCollapse && (
            <button
              type="button"
              onClick={onCollapse}
              aria-label="Show less"
              className="grid size-8 shrink-0 place-items-center rounded-lg text-text-muted hover:bg-surface-muted hover:text-foreground"
            >
              <ChevronDown className="size-4 rotate-180" aria-hidden />
            </button>
          )}
        </div>
        <p className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-small text-text-secondary">
          <span className="inline-flex items-center gap-1">
            <Icon className="size-3" aria-hidden /> {order.serviceLabel}
          </span>
          {order.paymentLabel ? (
            <span className="inline-flex items-center gap-1 font-semibold text-success">
              {order.paymentMethod === 'online' ? <Smartphone className="size-3" aria-hidden /> : <Banknote className="size-3" aria-hidden />}
              {order.paymentLabel}
            </span>
          ) : (
            stage.tone !== 'new' && stage.tone !== 'paid' && isUnpaid(order) && <span className={cn('font-semibold', order.upiState === 'waiting' ? 'text-violet-700 dark:text-violet-300' : 'text-warning')}>{unpaidLabel(order)}</span>
          )}
          {placedAt && (
            <span className="inline-flex items-center gap-1" title="Order time (IST)">
              <Clock className="size-3" aria-hidden /> {timeIST(placedAt)}
              {order.status !== 'completed' && order.status !== 'cancelled' && ` · ${since(placedAt)}`}
            </span>
          )}
          {(order.kotCount ?? 1) > 1 && <span>{order.kotCount} KOTs</span>}
          {billPrinted && order.status === 'confirmed' && <span className="font-bold text-emerald-700">✓ Bill printed</span>}
        </p>
        {(order.customerName || phone || order.createdBy) && (
          <p className="flex flex-wrap items-center gap-x-2 text-small text-text-muted">
            {order.customerName && <span className="font-semibold text-text-secondary">{order.customerName}</span>}
            {phone && <CustomerPhone whole={phone} name={order.customerName} />}
            {order.createdBy && (
              <span className="inline-flex items-center gap-1">
                <UserRound className="size-3" aria-hidden /> {order.createdBy}
              </span>
            )}
          </p>
        )}
      </div>

      {order.status === 'cancelled' && order.cancelReason && (
        <p className="mx-3.5 rounded-md bg-destructive-soft px-2 py-1 text-small text-destructive">{order.cancelReason}</p>
      )}

      {order.serviceAddress && (
        <div className="mx-3.5 space-y-1.5 rounded-lg bg-surface-muted p-2">
          <p className="flex items-start gap-1.5 text-small text-text-secondary">
            <MapPin className="mt-0.5 size-3.5 shrink-0 text-text-muted" aria-hidden />
            <span>{order.serviceAddress}</span>
          </p>
          {order.deliveryLocation && (
            <div className="flex flex-wrap gap-2">
              <a href={directionsUrl(order.deliveryLocation)} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 rounded-full bg-primary px-2.5 py-1 text-small font-semibold text-primary-foreground shadow-soft">
                <Navigation className="size-3" aria-hidden /> Directions
              </a>
            </div>
          )}
        </div>
      )}

      <ul className="mx-3.5 space-y-0.5 border-t border-dashed border-border pt-2">
        {items.map((item, i) => (
          <li key={i}>
            {grouped && showAll && (i === 0 || (order.items[i - 1].kotNo ?? 1) !== (item.kotNo ?? 1)) && (
              <p className="pt-1 text-[10px] font-bold uppercase tracking-wide text-text-muted first:pt-0">KOT {item.kotNo ?? 1}</p>
            )}
            <div className="flex items-start justify-between gap-2 text-caption">
              <span className="min-w-0 text-foreground">
                <span className="font-semibold">{item.quantity}×</span> {item.name}
                {item.addons && item.addons.length > 0 && (
                  <span className="block truncate text-small text-primary">+ {item.addons.join(', ')}</span>
                )}
                {item.note && (
                  <span className="ml-1 inline-flex items-center gap-1 rounded bg-warning-soft px-1 text-small font-semibold text-warning">
                    <MessageSquareText className="size-3" aria-hidden /> {item.note}
                  </span>
                )}
              </span>
              <span className="shrink-0 tabular-nums text-text-secondary">₹{item.lineTotal}</span>
            </div>
          </li>
        ))}
        {showAll &&
          cancelled.map((c, n) => (
            <li key={`x${n}`} className="flex items-center justify-between gap-2 text-caption text-red-600" title={c.reason ?? undefined}>
              <span className="min-w-0 line-through">
                {c.quantity}× {c.name}
              </span>
              <span className="shrink-0 text-small font-semibold">cancelled</span>
            </li>
          ))}
        {(!showAll || (cancelled.length > 0 && !open)) && (
          <li>
            <button type="button" onClick={() => setOpen(true)} className="text-small font-semibold text-primary hover:underline">
              {!showAll ? `+${order.items.length - PREVIEW} more` : ''}
              {cancelled.length > 0 && !open ? `${!showAll ? ' · ' : ''}${cancelled.length} cancelled` : ''}
            </button>
          </li>
        )}
      </ul>

      <div className="mx-3.5 border-t border-border pt-1.5 text-caption">
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="flex w-full items-center justify-between gap-2 text-left"
          aria-expanded={open}
          title="Show bill details"
        >
          <span className="text-small text-text-muted">
            {lineCount} {lineCount === 1 ? 'item' : 'items'}
            {discount > 0 && ` · −₹${Math.round(discount * 100) / 100} off`}
            {order.deliveryFee > 0 && ` · +₹${order.deliveryFee} delivery`}
          </span>
          <span className="flex items-center gap-1 text-base font-extrabold text-foreground">
            ₹{order.total}
            <ChevronDown className={cn('size-3.5 text-text-muted transition-transform', open && 'rotate-180')} aria-hidden />
          </span>
        </button>
        {open && (
          <div className="mt-1 space-y-0.5 rounded-lg bg-surface-muted/60 p-2">
            <Row label="Subtotal" value={`₹${order.subtotal}`} />
            {(order.billDiscount ?? 0) > 0 && <Row label="Bill discount" value={`−₹${order.billDiscount}`} muted />}
            {(order.couponDiscount ?? 0) > 0 && (
              <Row label={`Coupon ${order.couponCode ?? ''}`.trim()} value={`−₹${order.couponDiscount}`} muted />
            )}
            {order.coinsUsed > 0 && <Row label={`Coins used (${order.coinsUsed})`} value={`−₹${order.coinDiscount}`} muted />}
            {order.deliveryFee > 0 && <Row label="Delivery fee" value={`₹${order.deliveryFee}`} />}
            {order.vendorEarning != null && ((order.gatewayFee ?? 0) > 0 || (order.platformFee ?? 0) > 0) && (
              <p className="flex items-center justify-between text-small text-text-muted">
                <span>
                  Payment aggregator fee ₹{Math.round(((order.gatewayFee ?? 0) + (order.platformFee ?? 0)) * 100) / 100}
                </span>
                <span className="font-semibold text-success">You get ₹{order.vendorEarning}</span>
              </p>
            )}
            {order.payout && order.payout.amount !== null && (
              <p className="flex items-center justify-between gap-2 text-small text-text-muted">
                <span>
                  {order.payout.label}
                  {payoutDetail(order.payout) && ` · ${payoutDetail(order.payout)}`}
                </span>
                <span className="font-semibold">₹{order.payout.amount}</span>
              </p>
            )}
            {order.coinsEarned > 0 && (
              <p className="inline-flex items-center gap-1 text-small text-premium-foreground">
                <Coins className="size-3" aria-hidden /> +{order.coinsEarned} coins on payment
              </p>
            )}
            <PaymentBreakdown order={order} />
          </div>
        )}
      </div>

      {order.note && <p className="mx-3.5 rounded-md bg-surface-muted px-2 py-1 text-small text-text-secondary">“{order.note}”</p>}

      <div className="px-3.5">
        <AddedItems order={order} />
      </div>

      <div className="mt-auto space-y-2 px-3.5 pb-3">
        {/* The one thing to do next, full width. On a phone with the card opened, it stays above the bottom bar while the details scroll. */}
        <div className={cn('space-y-2', onCollapse && 'sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-10 -mx-3.5 border-t border-border bg-surface/95 px-3.5 py-2 shadow-[0_-8px_16px_-12px_rgba(16,24,40,0.3)] backdrop-blur')}>
        {order.status === 'placed' && (
          <AcceptWithTimer
            order={order}
            defaultMinutes={prepDefault}
            showMinutes={shopTimer}
            busy={busy}
            onAccept={(minutes) => onAction(order.id, 'confirmed', undefined, undefined, undefined, minutes)}
            onReject={() => guard('cancel_orders', () => setCancelling(true))}
          />
        )}
        <TimerPanel order={order} lateRing={lateRing} compact={!shopTimer} />
        {order.status === 'confirmed' && fullyPrepaid && (
          // Nothing to collect: the money already landed online.
          <Button
            size="sm"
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
            {billFirst && <FinalBillButton order={order} main={!billPrinted} className="h-9 flex-1" />}
            <Button
              size="sm"
              variant={billFirst && !billPrinted ? 'outline' : 'success'}
              className={cn('flex-1 font-extrabold', billFirst && !billPrinted && 'border-success/50 text-success')}
              leftIcon={<Wallet className="size-4" />}
              onClick={() => guard('settle_bills', () => setPaying(true))}
              disabled={busy}
            >
              Collect ₹{due ?? dueNow}
            </Button>
          </div>
        )}
        {order.status === 'paid' && (
          <Button
            size="sm"
            fullWidth
            leftIcon={<CheckCheck className="size-4" />}
            onClick={() => onAction(order.id, 'completed')}
            disabled={busy}
          >
            Complete
          </Button>
        )}
        </div>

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
            {cancellable && (
              <Button
                size="sm"
                variant="outline"
                className="w-full border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                leftIcon={<X className="size-4" />}
                onClick={() => setCancelling(true)}
                disabled={busy}
              >
                Cancel
              </Button>
            )}
          </div>
          {(mergeable || splittable) && (
            <DropdownMenu>
              <DropdownMenuTrigger asChild>
                <Button
                  size="sm"
                  variant="outline"
                  className="w-10 shrink-0 px-0"
                  aria-label="More: merge, split"
                  title="Merge or split"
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
              </DropdownMenuContent>
            </DropdownMenu>
          )}
        </div>
      </div>
      {order.whatsapp && (
        <p className="-mt-1 flex px-3.5 pb-2 flex-wrap items-center gap-1.5 text-small text-text-muted">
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
          onClose={() => setPaying(false)}
        onConfirm={(payment) => {
          onAction(order.id, 'paid', undefined, payment)
          setPaying(false)
          printPaid(order)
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
/** Counter · Waiter · Table QR · App: where the order came from. */
export function ChannelTag({ order }: { order: Pick<Order, 'channel' | 'createdBy'> }) {
  if (!order.channel) return null
  const meta = CHANNEL_META[order.channel]
  return (
    <span className={cn('inline-flex shrink-0 items-center rounded-full px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wide', meta.className)}>
      {meta.label}
      {order.channel === 'waiter' && order.createdBy ? ` · ${order.createdBy.split(' ')[0]}` : ''}
    </span>
  )
}

export function StageTag({ stage, small }: { stage: Stage; small?: boolean }) {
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
