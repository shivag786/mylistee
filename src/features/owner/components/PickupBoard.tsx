import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChannelTag } from './OrderCard'
import { CompleteAllOrders } from './CompleteAllOrders'
import { CustomerPhone } from './CustomerPhone'
import { OrderPanel } from './OrderPanel'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import type { Order, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'
import { isUnpaid, lastDigits, orderPhone, pickupLane, since, type PickupLane } from '../orderStage'
import { cn } from '@/utils/cn'

/** One colour per stage, the same as the table legend: red = accept, amber = making, green = ready. */
const LANES: { id: PickupLane; label: string; dot: string; stripe: string; ink: string; tag: string }[] = [
  { id: 'new', label: 'New', dot: 'bg-destructive', stripe: 'bg-destructive', ink: 'text-destructive', tag: 'bg-destructive text-white' },
  { id: 'making', label: 'Preparing', dot: 'bg-warning', stripe: 'bg-warning', ink: 'text-warning', tag: 'bg-warning text-warning-foreground' },
  { id: 'ready', label: 'Ready', dot: 'bg-success', stripe: 'bg-success', ink: 'text-success', tag: 'bg-success text-white' },
]
const LANE = Object.fromEntries(LANES.map((l) => [l.id, l])) as Record<PickupLane, (typeof LANES)[number]>

interface PickupBoardProps {
  /** The shop's open orders of the service shown (pickup, takeaway or delivery). */
  orders: Order[]
  onAction: (
    id: string,
    status: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
    reason?: string,
    prepMinutes?: number,
  ) => void
  busy?: boolean
  prepDefault?: number
  shopTimer?: boolean
  lateRing?: boolean
  /** Edit on an order: open it on the billing screen to add items. */
  onEdit?: (order: Order) => void
}

/** From this width the order opens in a panel beside the tiles; narrower, in a sheet. */
const PANEL_FROM = 1000

/** The board's own width (the side menu may be open or hidden). */
function useWidth() {
  const ref = useRef<HTMLDivElement>(null)
  const [width, setWidth] = useState(0)
  // Measured before the first paint, so the board never flashes the wrong layout.
  useLayoutEffect(() => {
    const el = ref.current
    if (!el) return
    setWidth(el.getBoundingClientRect().width)
    const ro = new ResizeObserver(([e]) => setWidth(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])
  return { ref, width }
}

/** The timer ran out and the food is not ready yet. */
function late(o: Order): boolean {
  return pickupLane(o) === 'making' && Boolean(o.readyBy) && new Date(o.readyBy!).getTime() < Date.now()
}

/**
 * The pickup / takeaway / delivery screen, POS style: every open order as a
 * tile, grouped New → Preparing → Ready (oldest first), with no buttons on the
 * tiles. Tap one: its panel shows the whole order and only the next step.
 */
export function PickupBoard({ orders, onAction, busy, prepDefault, shopTimer, lateRing, onEdit }: PickupBoardProps) {
  const { ref, width } = useWidth()
  const inline = width >= PANEL_FROM
  const lanes = useMemo(() => {
    const by: Record<PickupLane, Order[]> = { new: [], making: [], ready: [] }
    for (const o of orders) {
      const lane = pickupLane(o)
      if (lane) by[lane].push(o)
    }
    const at = (o: Order) => new Date(o.placedAt ?? o.createdAt ?? 0).getTime()
    for (const l of Object.values(by)) l.sort((a, b) => at(a) - at(b))
    return by
  }, [orders])
  const total = lanes.new.length + lanes.making.length + lanes.ready.length
  const [filter, setFilter] = useState<PickupLane | 'all'>('all')
  const [picked, setPicked] = useState<string | null>(null)
  const selected = orders.find((o) => o.id === picked && pickupLane(o)) ?? null

  // Beside the tiles there is always an order open: the oldest new one, else the first.
  useEffect(() => {
    if (!inline || selected) return
    const next = lanes.new[0] ?? lanes.making[0] ?? lanes.ready[0]
    setPicked(next?.id ?? null)
  }, [inline, selected, lanes])

  const shown = LANES.filter((l) => (filter === 'all' ? lanes[l.id].length > 0 : l.id === filter))

  const panel = selected && (
    <OrderPanel
      key={selected.id}
      order={selected}
      onAction={onAction}
      busy={busy}
      prepDefault={prepDefault}
      shopTimer={shopTimer}
      lateRing={lateRing}
      onEdit={onEdit}
      onClose={() => setPicked(null)}
    />
  )

  return (
    <div ref={ref} className={cn('relative', inline && 'grid grid-cols-[minmax(0,1fr)_24rem] items-start gap-5')}>
      <div className="min-w-0 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
        <div role="tablist" aria-label="Order stage" className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-0.5 [scrollbar-width:none]">
          {[{ id: 'all' as const, label: 'All', count: total, dot: '' }, ...LANES.map((l) => ({ id: l.id, label: l.label, count: lanes[l.id].length, dot: l.dot }))].map((c) => (
            <button
              key={c.id}
              type="button"
              role="tab"
              aria-selected={filter === c.id}
              onClick={() => setFilter(c.id)}
              className={cn(
                'inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3.5 text-caption font-semibold transition',
                filter === c.id ? 'bg-foreground text-background' : 'border border-border bg-surface text-foreground hover:border-foreground/40',
              )}
            >
              {c.dot && <span className={cn('size-2 rounded-full', c.dot)} aria-hidden />}
              {c.label} <b className="font-extrabold tabular-nums">{c.count}</b>
            </button>
          ))}
        </div>
        <CompleteAllOrders orders={orders} />
        </div>

        {shown.length === 0 ? (
          <p className="rounded-2xl border border-dashed border-border px-4 py-14 text-center text-caption text-text-muted">
            {filter === 'all' ? 'No open orders. New ones show up here by themselves.' : `No ${LANE[filter].label.toLowerCase()} orders`}
          </p>
        ) : (
          shown.map((l) => (
            <section key={l.id} aria-label={l.label} className="space-y-2.5">
              <h2 className={cn('flex items-center gap-2 text-small font-bold uppercase tracking-wider', l.ink)}>
                <span className={cn('size-2 rounded-full', l.dot)} aria-hidden />
                {l.label} · {lanes[l.id].length}
              </h2>
              <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,14rem),1fr))] gap-3">
                <AnimatePresence initial={false} mode="popLayout">
                  {lanes[l.id].map((o) => (
                    <motion.div key={o.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.18 }}>
                      <OrderTile order={o} lane={l.id} selected={selected?.id === o.id} onOpen={() => setPicked(o.id)} />
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            </section>
          ))
        )}
      </div>

      {inline ? (
        panel && (
          <aside aria-label={`Order #${selected?.token}`} className="sticky top-32 h-[calc(100dvh-10.5rem)] overflow-hidden rounded-2xl border border-border bg-surface shadow-soft">
            {panel}
          </aside>
        )
      ) : (
        <Sheet open={Boolean(selected)} onOpenChange={(o) => !o && setPicked(null)}>
          <SheetContent
            side={width < 640 ? 'bottom' : 'right'}
            showCloseButton={false}
            className={cn('gap-0 bg-surface p-0', width < 640 ? 'max-h-[88dvh] rounded-t-3xl' : 'w-full sm:max-w-md')}
          >
            <SheetTitle className="sr-only">Order #{selected?.token}</SheetTitle>
            {panel}
          </SheetContent>
        </Sheet>
      )}

    </div>
  )
}

/**
 * A tile: token, stage, source, who, a taste of the items, the amount. The
 * whole tile opens the order; only the number's eye and call buttons sit on top.
 */
function OrderTile({ order, lane, selected, onOpen }: { order: Order; lane: PickupLane; selected: boolean; onOpen: () => void }) {
  const l = LANE[lane]
  const isLate = late(order)
  const placedAt = order.placedAt ?? order.createdAt
  const items = order.items.map((i) => `${i.name}${i.quantity > 1 ? ` ×${i.quantity}` : ''}`).join(', ')
  const phone = orderPhone(order)
  const unpaid = isUnpaid(order)
  return (
    <div
      className={cn(
        'relative flex w-full overflow-hidden rounded-2xl border-[1.5px] bg-surface text-left shadow-soft transition hover:-translate-y-0.5 hover:shadow-md',
        lane === 'new' ? 'border-destructive ring-4 ring-destructive/10' : 'border-border',
        selected && 'border-primary ring-4 ring-primary/20',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        aria-pressed={selected}
        aria-label={`Order #${order.token}, ${order.customerName || 'Guest'}, ₹${order.total}, ${isLate ? 'Late' : l.label}: show details`}
        className="absolute inset-0 rounded-2xl outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
      />
      <span className={cn('w-1.5 shrink-0', isLate ? 'bg-destructive' : l.stripe)} aria-hidden />
      <span className="pointer-events-none relative flex min-w-0 flex-1 flex-col gap-1.5 px-3 py-2.5">
        <span className="flex items-center justify-between gap-2">
          <span className="font-mono text-xl font-extrabold tracking-wide text-foreground">#{order.token}</span>
          <span className={cn('rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide', isLate ? 'bg-destructive text-white' : l.tag)}>
            {isLate ? 'Late' : l.label}
          </span>
        </span>
        <span className="flex min-w-0 items-center gap-1.5 text-small text-text-secondary">
          <ChannelTag order={order} />
          <span className="truncate">{order.customerName || 'Guest'}</span>
        </span>
        {phone && (
          <span className="pointer-events-auto w-fit max-w-full">
            <CustomerPhone half={lastDigits(phone)} whole={phone} name={order.customerName} />
          </span>
        )}
        <span className="truncate text-caption text-foreground">{items || '—'}</span>
        <span className="flex items-center justify-between gap-2 border-t border-dashed border-border pt-1.5">
          <span className="text-lg font-extrabold tabular-nums text-foreground">₹{order.total}</span>
          <span className="flex items-center gap-1.5 text-small text-text-muted">
            <span className={cn('rounded-full px-1.5 text-[10px] font-black', unpaid ? 'bg-destructive-soft text-destructive' : 'bg-success-soft text-success')}>
              {unpaid ? 'UNPAID' : 'PAID'}
            </span>
            {placedAt && since(placedAt)}
          </span>
        </span>
      </span>
    </div>
  )
}
