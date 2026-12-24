import { useState } from 'react'
import { Check, MessageSquareText, Pencil, Phone, Printer, ReceiptText, UserRound, X } from 'lucide-react'
import { ChannelTag, MainAction, StageTag } from './OrderCard'
import { EditOrderDialog } from './EditOrderDialog'
import { CancelOrderDialog } from './CancelOrderDialog'
import { AddedItems } from './OrderTimer'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import type { Order, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'
import { isUnpaid, orderStage, pickupLane, since, timeIST } from '../orderStage'
import { useAccess } from '@/features/owner/staffAccess'
import { cn } from '@/utils/cn'

export interface OrderPanelProps {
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
  prepDefault?: number
  shopTimer?: boolean
  lateRing?: boolean
  /** Edit: open the order on the billing screen (add items, KOT goes out); else the old edit box. */
  onEdit?: (order: Order) => void
  onClose: () => void
}

/**
 * One pickup / takeaway / delivery order, opened from its tile: who, what, the
 * money, and only the next step as one big button. KOT again, print, edit and
 * cancel stay as small links.
 */
export function OrderPanel({ order, onAction, busy, prepDefault, shopTimer, lateRing, onEdit, onClose }: OrderPanelProps) {
  const print = usePrintOrder()
  const { guard } = useAccess()
  const [editing, setEditing] = useState(false)
  const [cancelling, setCancelling] = useState(false)
  const lane = pickupLane(order)
  const placedAt = order.placedAt ?? order.createdAt
  const open = order.status === 'confirmed' || order.status === 'paid'
  const steps = [
    { label: 'Placed', at: timeIST(placedAt), done: true },
    { label: 'Making', at: order.confirmedAt ? timeIST(order.confirmedAt) : '', done: lane !== 'new' },
    { label: 'Ready', at: order.readyAt ? timeIST(order.readyAt) : '', done: lane === 'ready' },
    { label: 'Given', at: '', done: false },
  ]
  const now = steps.findIndex((s) => !s.done)

  return (
    <div className="flex h-full min-h-0 flex-col">
      <div className="space-y-3 border-b border-border px-5 pb-4 pt-4">
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1 space-y-1.5">
            <p className="font-mono text-2xl font-extrabold tracking-wide text-foreground">#{order.token}</p>
            <p className="flex flex-wrap items-center gap-1.5 text-small text-text-secondary">
              <StageTag stage={orderStage(order)} small />
              <ChannelTag order={order} />
              <span>{order.serviceLabel}</span>
              {placedAt && <span>· {since(placedAt) === 'just now' ? 'just now' : `${since(placedAt)} ago`}</span>}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close"
            className="grid size-9 shrink-0 place-items-center rounded-xl border border-border text-text-secondary transition hover:border-primary hover:text-primary"
          >
            <X className="size-4" aria-hidden />
          </button>
        </div>
        {order.status !== 'placed' && (
          <ol className="grid grid-cols-4" aria-label="Order progress">
            {steps.map((s, i) => (
              <li key={s.label} className={cn('flex flex-col items-center gap-1 text-[11px]', s.done ? 'font-semibold text-foreground' : 'text-text-muted', i === now && 'font-bold text-foreground')}>
                <span
                  className={cn(
                    'grid size-6 place-items-center rounded-full border-2',
                    s.done ? 'border-primary bg-primary text-primary-foreground' : i === now ? 'border-warning bg-warning/15' : 'border-border',
                  )}
                >
                  {s.done && <Check className="size-3.5" strokeWidth={3} aria-hidden />}
                </span>
                {s.label}
                <span className="h-3 font-medium text-text-muted">{s.at}</span>
              </li>
            ))}
          </ol>
        )}
      </div>

      <div className="min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4 text-caption">
        <div className="flex items-center gap-3 rounded-xl bg-surface-muted/70 px-3 py-2.5">
          <UserRound className="size-5 shrink-0 text-text-muted" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-bold text-foreground">{order.customerName || 'Guest'}</span>
            {order.deliveryPhone ? (
              <a href={`tel:+91${order.deliveryPhone}`} className="inline-flex items-center gap-1 text-text-secondary hover:text-primary">
                <Phone className="size-3" aria-hidden /> {order.deliveryPhone}
              </a>
            ) : (
              <span className="text-text-muted">No mobile</span>
            )}
          </span>
        </div>

        <ul className="space-y-2">
          {order.items.map((item, i) => (
            <li key={i} className="flex items-start justify-between gap-3">
              <span className="min-w-0 text-foreground">
                <span className="font-bold">{item.quantity}×</span> {item.name}
                {item.addons && item.addons.length > 0 && <span className="block text-small text-primary">+ {item.addons.join(', ')}</span>}
                {item.note && (
                  <span className="mt-0.5 flex items-center gap-1 text-small text-text-secondary">
                    <MessageSquareText className="size-3" aria-hidden /> {item.note}
                  </span>
                )}
              </span>
              <span className="shrink-0 font-semibold tabular-nums text-foreground">₹{item.lineTotal}</span>
            </li>
          ))}
        </ul>
        <AddedItems order={order} />
        {order.note && <p className="rounded-lg bg-surface-muted px-2.5 py-1.5 text-small text-text-secondary">“{order.note}”</p>}

        <div className="space-y-1 border-t border-dashed border-border pt-3">
          <p className="flex justify-between text-text-secondary">
            <span>Item total</span>
            <span className="tabular-nums">₹{order.subtotal}</span>
          </p>
          {order.total !== order.subtotal && (
            <p className="flex justify-between text-text-secondary">
              <span>After offers & fees</span>
              <span className="tabular-nums">₹{order.total}</span>
            </p>
          )}
          <p className="flex justify-between text-body font-extrabold text-foreground">
            <span>{isUnpaid(order) ? 'To collect' : order.paymentLabel ? `Paid · ${order.paymentLabel}` : 'Total'}</span>
            <span className="tabular-nums">₹{isUnpaid(order) ? (order.amountDue ?? order.total) : order.total}</span>
          </p>
        </div>

        <div className="flex flex-wrap gap-x-4 gap-y-2 text-small font-bold">
          {open && (
            <button type="button" onClick={() => void print(order, 'kot')} className="inline-flex items-center gap-1.5 text-primary hover:underline">
              <Printer className="size-3.5" aria-hidden /> KOT
            </button>
          )}
          <button type="button" onClick={() => void print(order, 'bill')} className="inline-flex items-center gap-1.5 text-primary hover:underline">
            <ReceiptText className="size-3.5" aria-hidden /> Print bill
          </button>
          {(order.status === 'placed' || order.status === 'confirmed') && (
            <button type="button" onClick={() => (onEdit ? onEdit(order) : setEditing(true))} className="inline-flex items-center gap-1.5 text-primary hover:underline">
              <Pencil className="size-3.5" aria-hidden /> Edit
            </button>
          )}
          {order.status === 'confirmed' && (
            <button type="button" onClick={() => guard('cancel_orders', () => setCancelling(true))} className="inline-flex items-center gap-1.5 text-destructive hover:underline">
              <X className="size-3.5" aria-hidden /> Cancel
            </button>
          )}
        </div>
      </div>

      <div className="space-y-2 border-t border-border bg-surface px-5 py-4">
        <MainAction order={order} onAction={onAction} busy={busy} prepDefault={prepDefault} shopTimer={shopTimer} lateRing={lateRing} flow="pickup" panel />
      </div>

      {editing && <EditOrderDialog order={order} onClose={() => setEditing(false)} />}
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
    </div>
  )
}
