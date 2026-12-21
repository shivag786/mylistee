import { useState, type ComponentProps } from 'react'
import { ChevronDown } from 'lucide-react'
import { OrderCard } from './OrderCard'
import { STAGE_CLASS, orderStage, timeIST } from '../orderStage'
import { cn } from '@/utils/cn'

/** Column sizes shared by the header and the rows (wide screens). */
export const ORDER_ROW_COLS =
  'md:grid-cols-[6.5rem_6.5rem_7rem_minmax(0,1fr)_minmax(0,1.5fr)_6.5rem_5.5rem_6rem_1.5rem]'

const day = (iso: string) =>
  new Date(iso).toLocaleDateString('en-IN', {
    day: 'numeric',
    month: 'short',
    timeZone: 'Asia/Kolkata',
  })

export function OrderListHeader() {
  return (
    <div
      className={cn(
        'hidden gap-3 border-b border-border bg-surface-muted px-4 py-2 text-[11px] font-bold uppercase tracking-wide text-text-muted md:grid',
        ORDER_ROW_COLS,
      )}
    >
      <span>Order</span>
      <span>Time</span>
      <span>Table / type</span>
      <span>Customer</span>
      <span>Items</span>
      <span>Payment</span>
      <span className="text-right">Total</span>
      <span>Status</span>
      <span />
    </div>
  )
}

/**
 * A past order as one line: number, time, table, customer, items, payment,
 * total, status. Tap it for the full order with print, WhatsApp and edit.
 */
export function OrderListRow({ order, ...card }: ComponentProps<typeof OrderCard>) {
  const [open, setOpen] = useState(false)
  const stage = orderStage(order)
  const at = order.paidAt ?? order.placedAt ?? order.createdAt
  const items = order.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')
  const count = order.items.reduce((s, i) => s + i.quantity, 0)

  return (
    <div className={cn('border-b border-border last:border-b-0', open && 'bg-surface-muted/40')}>
      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-expanded={open}
        className={cn(
          'grid w-full grid-cols-[1fr_auto] items-center gap-x-3 gap-y-0.5 px-4 py-2.5 text-left text-caption hover:bg-surface-muted/60 md:gap-y-0',
          ORDER_ROW_COLS,
        )}
      >
        <span className="flex items-baseline gap-1.5">
          <span className="font-mono font-bold text-foreground">#{order.token}</span>
          {order.serial ? (
            <span className="text-small text-text-muted">No. {order.serial}</span>
          ) : null}
        </span>
        <span className="text-right text-small text-text-secondary md:text-left">
          {at ? (
            <>
              {timeIST(at)} <span className="text-text-muted">· {day(at)}</span>
            </>
          ) : (
            '—'
          )}
        </span>
        <span className="truncate font-semibold text-foreground">
          {order.tableLabel ? `Table ${order.tableLabel}` : order.serviceLabel}
        </span>
        <span className="truncate text-right text-text-secondary md:text-left">
          {order.customerName ?? <span className="text-text-muted">—</span>}
        </span>
        <span
          className="col-span-2 truncate text-small text-text-secondary md:col-span-1"
          title={items}
        >
          <span className="font-semibold text-foreground">{count}</span> · {items}
        </span>
        <span
          className={cn(
            'truncate text-small font-semibold',
            order.status === 'cancelled'
              ? 'text-destructive'
              : order.paymentLabel
                ? 'text-success'
                : 'text-warning',
          )}
        >
          {order.status === 'cancelled' ? 'Cancelled' : (order.paymentLabel ?? 'Unpaid')}
        </span>
        <span
          className={cn(
            'text-right font-extrabold tabular-nums text-foreground',
            order.status === 'cancelled' && 'text-text-muted line-through',
          )}
        >
          ₹{order.total}
        </span>
        <span className="hidden md:block">
          <span
            className={cn(
              'inline-flex rounded-full px-2 py-0.5 text-[11px] font-bold uppercase tracking-wide',
              STAGE_CLASS[stage.tone],
              stage.tone === 'new' && 'animate-none',
            )}
          >
            {stage.label}
          </span>
        </span>
        <ChevronDown
          className={cn(
            'hidden size-4 text-text-muted transition-transform md:block',
            open && 'rotate-180',
          )}
          aria-hidden
        />
      </button>
      {open && (
        <div className="px-3 pb-3 md:px-4">
          <div className="mx-auto max-w-xl overflow-hidden rounded-xl border border-border bg-surface">
            <OrderCard order={order} {...card} defaultOpen flat />
          </div>
        </div>
      )}
    </div>
  )
}
