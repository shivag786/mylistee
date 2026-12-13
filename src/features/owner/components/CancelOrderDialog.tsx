import { useEffect, useState } from 'react'
import { AlertTriangle, Armchair, X } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import type { Order } from '../orderTypes'
import { cn } from '@/utils/cn'

const REASONS = ['Customer left', 'Customer changed mind', 'Wrong order', 'Item not available', 'Duplicate order', 'Test order']

/**
 * Cancelling (or rejecting) can't be undone, so the order is shown first —
 * token, table, items and total — with a reason, before anything happens.
 */
export function CancelOrderDialog({
  order,
  open,
  busy,
  onClose,
  onConfirm,
}: {
  order: Order
  open: boolean
  busy?: boolean
  onClose: () => void
  onConfirm: (reason: string) => void
}) {
  const [reason, setReason] = useState('')
  useEffect(() => {
    if (open) setReason('')
  }, [open])

  const rejecting = order.status === 'placed'
  const verb = rejecting ? 'Reject' : 'Cancel'
  const paidOnline = (order.onlineAmount ?? 0) > 0 && Boolean(order.paidOnline)

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle className="flex items-center gap-2 text-destructive">
            <AlertTriangle className="size-5" aria-hidden /> {verb} order #{order.token}?
          </DialogTitle>
          <DialogDescription>Check it is the right order. This can't be undone.</DialogDescription>
        </DialogHeader>

        <div className="space-y-2 rounded-xl border border-border bg-surface-muted/60 p-3">
          <div className="flex flex-wrap items-center gap-2 text-caption">
            <span className="font-mono text-body font-bold tracking-wider">#{order.token}</span>
            {order.serial ? <span className="rounded bg-secondary px-1.5 text-small font-bold text-secondary-foreground">No. {order.serial}</span> : null}
            {order.tableLabel ? (
              <span className="inline-flex items-center gap-1 rounded bg-primary/10 px-1.5 text-small font-bold text-primary">
                <Armchair className="size-3" aria-hidden /> Table {order.tableLabel}
              </span>
            ) : (
              <span className="text-small text-text-secondary">{order.serviceLabel}</span>
            )}
            <span className="ml-auto text-small text-text-secondary">{order.customerName ?? 'Customer'}</span>
          </div>
          <ul className="max-h-40 space-y-0.5 overflow-y-auto border-t border-border pt-2 text-caption">
            {order.items.map((i, k) => (
              <li key={k} className="flex justify-between gap-2">
                <span className="min-w-0 truncate">
                  {i.quantity}× {i.name}
                </span>
                <span className="shrink-0 text-text-secondary">₹{i.lineTotal}</span>
              </li>
            ))}
          </ul>
          <p className="flex justify-between border-t border-border pt-2 text-body font-extrabold">
            <span>Total</span>
            <span>₹{order.total}</span>
          </p>
        </div>

        {paidOnline && (
          <p className="rounded-lg bg-warning-soft px-3 py-2 text-caption font-semibold text-warning">
            ₹{order.onlineAmount} was paid online for this order. Refund it to the customer.
          </p>
        )}

        <div className="space-y-2">
          <p className="text-caption font-semibold">Why? <span className="font-normal text-text-secondary">(optional)</span></p>
          <div className="flex flex-wrap gap-1.5">
            {REASONS.map((r) => (
              <button
                key={r}
                type="button"
                onClick={() => setReason(reason === r ? '' : r)}
                className={cn(
                  'rounded-full border px-2.5 py-1 text-small font-semibold',
                  reason === r ? 'border-destructive bg-destructive/10 text-destructive' : 'border-border text-text-secondary hover:border-foreground/40',
                )}
              >
                {r}
              </button>
            ))}
          </div>
          <Input value={reason} maxLength={160} onChange={(e) => setReason(e.target.value)} placeholder="Or write a reason" aria-label="Reason" />
        </div>

        <DialogFooter className="flex-row gap-2">
          <Button variant="outline" className="flex-1" autoFocus onClick={onClose}>
            Keep order
          </Button>
          <Button variant="danger" className="flex-1" leftIcon={<X className="size-4" />} isLoading={busy} onClick={() => onConfirm(reason)}>
            Yes, {verb.toLowerCase()}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
