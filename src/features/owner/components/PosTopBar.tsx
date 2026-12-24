import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ListOrdered, Plus, ReceiptText, Search, Settings2, Utensils } from 'lucide-react'
import { PrinterButton } from '@/features/pos/PrinterSettings'
import { SERVICE_META } from '@/features/orders/serviceTypes'
import type { ServiceType } from '@/features/orders/serviceTypes'
import { useAccess } from '@/features/owner/staffAccess'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'

export interface PosTopBarProps {
  /** The services the shop runs (dine_in, pickup, takeaway, delivery). */
  modes: string[]
  /** The screen shown: one of the modes, or the order history. */
  active: string | 'orders'
  /** Open orders and new ones waiting to be accepted, per service. */
  counts?: (mode: string) => { open: number; fresh: number }
  /** Switch service in place (Quick order); otherwise the tabs link to Quick order. */
  onMode?: (mode: string) => void
  /** Start a bill in place (Quick order); otherwise the button links to Quick order. */
  onNewOrder?: () => void
  /** Dine-in: the tables are the way in, so no "New order" button. */
  newOrder?: 'shown' | 'hidden'
  /** On a pickup bill: in place of "New order", back to that service's open orders (with their count). */
  backToOrders?: { label: string; count: number; onClick: () => void }
  /** Keep the tabs in sight on a phone too (boards; a bill needs the room for dishes). */
  pinned?: boolean
}

/**
 * The POS bar on every order screen (Dine-in · Pickup · Orders), Petpooja-style:
 * the service tabs, a bill / token search, the printer, order settings and
 * "New order". Fixed under the panel's top bar on a computer.
 */
export function PosTopBar({ modes, active, counts, onMode, onNewOrder, newOrder = 'shown', backToOrders, pinned }: PosTopBarProps) {
  const navigate = useNavigate()
  const { isStaff, canOpen } = useAccess()
  const [q, setQ] = useState('')
  const tabs = [...modes].sort((a, b) => Number(b === 'dine_in') - Number(a === 'dine_in'))

  function find(e: FormEvent) {
    e.preventDefault()
    const term = q.trim()
    if (!term) return
    navigate(`${ROUTES.owner.orders}?tab=all&range=any&q=${encodeURIComponent(term)}`)
    setQ('')
  }

  const tabClass = (on: boolean) =>
    cn(
      'relative inline-flex h-11 flex-1 items-center justify-center gap-1.5 rounded-xl px-3 text-caption font-bold transition sm:flex-none sm:px-4',
      on ? 'text-primary-foreground' : 'text-text-secondary hover:text-foreground',
    )
  const pill = (on: boolean) => (on ? <motion.span layoutId="pos-tab" className="absolute inset-0 -z-10 rounded-xl bg-primary shadow-sm" /> : null)

  return (
    <header
      className={cn(
        'flex flex-wrap items-center gap-2 lg:sticky lg:z-20 lg:-mx-2 lg:shrink-0 lg:rounded-b-2xl lg:border-b lg:border-border lg:bg-background/95 lg:px-2 lg:py-2 lg:backdrop-blur',
        // The bill screens scroll inside themselves; the orders page scrolls as a whole.
        active === 'orders' ? 'lg:top-12 lg:-mt-2' : 'lg:top-0',
        pinned && 'max-lg:sticky max-lg:top-16 max-lg:z-20 max-lg:-mx-1 max-lg:bg-background/95 max-lg:px-1 max-lg:py-1.5 max-lg:backdrop-blur',
      )}
    >
      <h1 className="sr-only">{active === 'orders' ? 'Order history' : 'Quick order'}</h1>
      <nav aria-label="Order screens" className="isolate flex w-full gap-1 rounded-2xl bg-surface-muted p-1 sm:w-auto">
        {tabs.map((m) => {
          const meta = SERVICE_META[m as ServiceType]
          const Icon = meta?.icon ?? Utensils
          const on = active === m
          const c = counts?.(m)
          const badge = c?.fresh ? (
            <span className="whitespace-nowrap rounded-full bg-destructive px-1.5 text-[11px] font-black text-white tabular-nums">
              {c.fresh}
              <span className="max-sm:hidden"> new</span>
            </span>
          ) : c?.open ? (
            <span className={cn('rounded-full px-1.5 text-[11px] font-black tabular-nums', on ? 'bg-primary-foreground text-primary' : 'bg-surface text-text-secondary')}>
              {c.open}
            </span>
          ) : null
          const body = (
            <>
              {pill(on)}
              <Icon className="size-4 max-sm:hidden" aria-hidden />
              {meta?.label ?? m}
              {badge}
            </>
          )
          return onMode ? (
            <button key={m} type="button" aria-current={on ? 'page' : undefined} onClick={() => onMode(m)} className={tabClass(on)}>
              {body}
            </button>
          ) : (
            <Link key={m} to={`${ROUTES.owner.quickOrder}?mode=${m}`} className={tabClass(on)}>
              {body}
            </Link>
          )
        })}
        <Link to={ROUTES.owner.orders} aria-current={active === 'orders' ? 'page' : undefined} className={tabClass(active === 'orders')}>
          {pill(active === 'orders')}
          <ReceiptText className="size-4 max-sm:hidden" aria-hidden />
          Orders
        </Link>
      </nav>

      <div className="flex flex-1 items-center justify-end gap-2 max-sm:has-[>:last-child.max-sm\:hidden]:hidden">
        <form onSubmit={find} role="search" className="relative hidden w-56 md:block">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
          <input
            value={q}
            onChange={(e) => setQ(e.target.value)}
            placeholder="Bill / token no."
            aria-label="Find a bill by token, number, table or name"
            className="h-10 w-full rounded-xl border border-border bg-surface pl-9 pr-3 text-caption text-foreground outline-none transition placeholder:text-text-muted focus:border-primary"
          />
        </form>
        {/* On a phone the dishes need the room: the owner has both in Settings. */}
        <span className={cn('contents', !isStaff && 'max-sm:hidden')}>
          <PrinterButton />
        </span>
        {canOpen(ROUTES.owner.settingsOrders) && (
          <Link
            to={ROUTES.owner.settingsOrders}
            title="Order & KOT settings"
            aria-label="Order & KOT settings"
            className="grid size-10 shrink-0 place-items-center rounded-xl max-sm:hidden border border-border bg-surface text-text-secondary transition hover:border-primary hover:text-primary"
          >
            <Settings2 className="size-4" aria-hidden />
          </Link>
        )}
        {backToOrders ? (
          <button
            type="button"
            onClick={backToOrders.onClick}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-caption font-bold text-primary-foreground shadow-soft transition hover:bg-primary-hover"
          >
            <ListOrdered className="size-4" aria-hidden /> {backToOrders.label}
            <span className="rounded-full bg-primary-foreground/20 px-1.5 text-[11px] font-black tabular-nums">{backToOrders.count}</span>
          </button>
        ) : newOrder === 'hidden' ? null : onNewOrder ? (
          <button
            type="button"
            onClick={onNewOrder}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-caption font-bold text-primary-foreground shadow-soft transition hover:bg-primary-hover"
          >
            <Plus className="size-4" aria-hidden /> New order
            <kbd className="hidden text-[10px] font-semibold opacity-75 lg:inline">F2</kbd>
          </button>
        ) : (
          <Link
            to={`${ROUTES.owner.quickOrder}?new=1`}
            className="inline-flex h-10 shrink-0 items-center gap-1.5 rounded-xl bg-primary px-4 text-caption font-bold text-primary-foreground shadow-soft transition hover:bg-primary-hover"
          >
            <Plus className="size-4" aria-hidden /> New order
          </Link>
        )}
      </div>
    </header>
  )
}
