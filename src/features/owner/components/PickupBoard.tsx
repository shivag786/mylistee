import { useLayoutEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { BellRing, ChefHat, HandPlatter, Plus } from 'lucide-react'
import { OrderCard } from './OrderCard'
import type { Order, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'
import { pickupLane, type PickupLane } from '../orderStage'
import { cn } from '@/utils/cn'

const LANES: { id: PickupLane; label: string; hint: string; icon: typeof BellRing; tone: string; chip: string }[] = [
  { id: 'new', label: 'New', hint: 'Accept to start making', icon: BellRing, tone: 'border-warning/40 bg-warning/10 text-warning-foreground', chip: 'bg-warning text-warning-foreground' },
  { id: 'making', label: 'Making', hint: 'Tap Ready when it is packed', icon: ChefHat, tone: 'border-info/30 bg-info-soft text-info', chip: 'bg-info text-white' },
  { id: 'ready', label: 'Ready', hint: 'Collect or hand over', icon: HandPlatter, tone: 'border-success/30 bg-success-soft text-success', chip: 'bg-success text-white' },
]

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
  /** Back to the bill screen for a new counter order. */
  onNewBill: () => void
}

/** Narrower than this, three columns squeeze the cards: tabs instead. */
const COLUMNS_FROM = 960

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

/**
 * The pickup / takeaway / delivery board: New → Making → Ready, oldest first.
 * Three columns when the board is wide enough; tabs on a phone or a narrow screen. Each card shows
 * only its next step; tap it for the whole order (Edit, Print, Cancel).
 */
export function PickupBoard({ orders, onAction, busy, prepDefault, shopTimer, lateRing, onNewBill }: PickupBoardProps) {
  const { ref, width } = useWidth()
  const phone = width > 0 && width < COLUMNS_FROM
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
  // On a phone: the lane with something to do first.
  const [tab, setTab] = useState<PickupLane | null>(null)
  const shown: PickupLane = tab ?? (lanes.new.length ? 'new' : lanes.making.length ? 'making' : lanes.ready.length ? 'ready' : 'new')

  const card = (o: Order) => (
    <motion.div key={o.id} layout initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0, scale: 0.96 }} transition={{ duration: 0.18 }}>
      <OrderCard order={o} onAction={onAction} busy={busy} prepDefault={prepDefault} shopTimer={shopTimer} lateRing={lateRing} compact flow="pickup" />
    </motion.div>
  )

  const empty = (lane: PickupLane) => (
    <p className="rounded-2xl border border-dashed border-border px-3 py-8 text-center text-caption text-text-muted">
      {lane === 'new' ? 'No new orders' : lane === 'making' ? 'Nothing being made' : 'Nothing waiting to be picked up'}
    </p>
  )

  return (
    <div ref={ref} className="relative pb-20 lg:pb-0">
      {phone ? (
        <div className="space-y-3">
          <div role="tablist" aria-label="Order stage" className="grid grid-cols-3 gap-2">
            {LANES.map((l) => (
              <button
                key={l.id}
                type="button"
                role="tab"
                aria-selected={shown === l.id}
                onClick={() => setTab(l.id)}
                className={cn(
                  'h-11 rounded-xl border text-caption font-extrabold transition',
                  shown === l.id ? cn(l.tone, 'ring-2 ring-current/30') : 'border-border bg-surface text-text-secondary',
                )}
              >
                {l.label} {lanes[l.id].length}
              </button>
            ))}
          </div>
          <div className="space-y-2.5">
            <AnimatePresence initial={false} mode="popLayout">
              {lanes[shown].map(card)}
            </AnimatePresence>
            {lanes[shown].length === 0 && empty(shown)}
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-3 items-start gap-3 lg:gap-4">
          {LANES.map((l) => (
            <section key={l.id} aria-label={l.label} className="min-w-0 space-y-2.5 rounded-2xl bg-surface-muted p-2.5">
              <header className="flex items-center gap-2 px-1 pt-0.5">
                <l.icon className="size-4 text-text-secondary" aria-hidden />
                <h2 className="text-body font-extrabold text-foreground">{l.label}</h2>
                <span className={cn('min-w-6 rounded-full px-2 text-center text-small font-black tabular-nums', l.chip)}>{lanes[l.id].length}</span>
                <span className="ml-auto hidden truncate text-small text-text-muted xl:inline">{l.hint}</span>
              </header>
              <AnimatePresence initial={false} mode="popLayout">
                {lanes[l.id].map(card)}
              </AnimatePresence>
              {lanes[l.id].length === 0 && empty(l.id)}
            </section>
          ))}
        </div>
      )}
      <button
        type="button"
        onClick={onNewBill}
        className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] right-4 z-30 inline-flex h-13 items-center gap-2 rounded-full bg-primary px-5 text-body font-extrabold text-primary-foreground shadow-lg shadow-primary/30 transition hover:bg-primary/90 lg:bottom-6 lg:right-6"
      >
        <Plus className="size-5" aria-hidden /> New bill
      </button>
    </div>
  )
}
