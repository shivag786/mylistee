import { useMemo, useState } from 'react'
import { motion } from 'framer-motion'
import { CheckCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Checkbox } from '@/components/ui/checkbox'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { MESSAGES } from '@/constants/messages'
import { PayWayTiles } from '@/features/pos/PayWayTiles'
import { QUICK_WAYS, type PayWay } from '@/features/pos/payWays'
import { formatRupees } from '@/features/wallet/coinMoney'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { useCompleteMany } from '../hooks/useOrders'
import { orderStage, timeIST } from '../orderStage'
import type { Order, PaymentMethodKey } from '../orderTypes'
import { useAccess } from '../staffAccess'

/** Fewer than this and closing them one by one is as quick. */
const FROM = 2
/** What the server takes in one go (config/orders.php complete_many). */
const MOST = 60

const dueOf = (o: Order) => (o.status === 'confirmed' ? Math.max(0, o.amountDue ?? o.total) : 0)

/**
 * "Complete all orders": the rush is over, everyone has paid and gone. One tap
 * lists every accepted order, the vendor says cash or UPI once (or per order),
 * unticks who has not paid, and saves. New orders are never closed from here.
 */
export function CompleteAllOrders({ orders, className }: { orders: Order[]; className?: string }) {
  const { guard } = useAccess()
  const [open, setOpen] = useState(false)
  const ready = orders.filter((o) => o.status === 'confirmed' || o.status === 'paid')
  if (ready.length < FROM && !open) return null
  return (
    <>
      <Button
        variant="success"
        size="sm"
        className={cn('font-bold', className)}
        leftIcon={<CheckCheck className="size-4" />}
        onClick={() => guard('settle_bills', () => setOpen(true))}
      >
        Complete all orders
      </Button>
      {open && <CompleteAllDialog orders={ready} fresh={orders.filter((o) => o.status === 'placed').length} onClose={() => setOpen(false)} />}
    </>
  )
}

function CompleteAllDialog({ orders, fresh, onClose }: { orders: Order[]; fresh: number; onClose: () => void }) {
  const complete = useCompleteMany()
  // The list stays as it was opened: an order that comes in meanwhile is never closed unseen.
  const [list] = useState(() => orders.slice(0, MOST))
  const [off, setOff] = useState<Set<string>>(new Set())
  const [all, setAll] = useState<PayWay | null>(null)
  const [own, setOwn] = useState<Record<string, PayWay>>({})
  // A customer who chose UPI in the cart starts on UPI.
  const wayOf = (o: Order) => own[o.id] ?? (o.upiState === 'waiting' ? 'upi' : all)

  const picked = useMemo(() => list.filter((o) => !off.has(o.id)), [list, off])
  const total = Math.round(picked.reduce((s, o) => s + dueOf(o), 0) * 100) / 100
  const missing = picked.some((o) => dueOf(o) > 0 && !wayOf(o))
  const flip = (id: string) =>
    setOff((was) => {
      const next = new Set(was)
      if (!next.delete(id)) next.add(id)
      return next
    })

  function save() {
    complete.mutate(
      picked.map((o) => ({ id: o.id, payment_method: (wayOf(o) ?? 'cod') as PaymentMethodKey })),
      {
        onSuccess: ({ done, amount, skipped }) => {
          if (done.length) toast.success(`${done.length} ${done.length === 1 ? 'order' : 'orders'} completed`, `${formatRupees(amount)} collected`)
          if (skipped.length)
            toast.error(`${skipped.length} not completed`, skipped.map((s) => `${s.token ? `#${s.token}: ` : ''}${s.reason}`).join(' '))
          onClose()
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !complete.isPending && onClose()}>
      <DialogContent className="flex max-h-[92dvh] max-w-xl flex-col gap-4">
        <DialogHeader>
          <DialogTitle>Complete all orders</DialogTitle>
          <DialogDescription>
            Marks them paid and done. Untick anyone who has not paid yet.
            {fresh > 0 && ` ${fresh} new ${fresh === 1 ? 'order' : 'orders'} not accepted yet will stay.`}
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-1.5">
          <p className="text-caption font-semibold text-foreground">How did they pay?</p>
          <PayWayTiles
            ways={QUICK_WAYS}
            value={all}
            onChange={(w) => {
              setAll(w)
              setOwn({})
            }}
            label="How did they pay"
            className="grid-cols-3"
          />
          {all && <p className="text-small text-text-secondary">Someone paid another way? Change it on that order.</p>}
        </div>

        <ul className="-mx-1 min-h-0 flex-1 space-y-2 overflow-y-auto px-1">
          {list.map((o) => {
            const on = !off.has(o.id)
            const due = dueOf(o)
            const name = o.tableLabel ? `Table ${o.tableLabel}` : `#${o.token}`
            return (
              <motion.li key={o.id} layout="position" className={cn('rounded-2xl border border-border p-2.5', !on && 'bg-surface-muted opacity-60')}>
                <label className="flex min-h-11 cursor-pointer items-center gap-3">
                  <Checkbox checked={on} onCheckedChange={() => flip(o.id)} aria-label={name} />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-body font-bold text-foreground">
                      {name}
                      {o.customerName && <span className="font-medium text-text-secondary"> · {o.customerName}</span>}
                    </span>
                    <span className="block truncate text-small text-text-secondary">
                      {timeIST(o.placedAt ?? o.createdAt)} · {orderStage(o).label}
                    </span>
                  </span>
                  <span className="shrink-0 text-body font-extrabold tabular-nums text-foreground">
                    {due > 0 ? formatRupees(due) : <span className="text-caption text-success">Already paid</span>}
                  </span>
                </label>
                {on && due > 0 && (all || o.upiState === 'waiting') && (
                  <PayWayTiles
                    small
                    ways={QUICK_WAYS}
                    value={wayOf(o)}
                    onChange={(w) => setOwn((was) => ({ ...was, [o.id]: w }))}
                    label={`${name} paid by`}
                    className="mt-2 grid-cols-3"
                  />
                )}
              </motion.li>
            )
          })}
        </ul>

        <DialogFooter className="flex-col gap-2 sm:flex-col">
          {missing && <p className="text-center text-caption text-text-secondary">Tap Cash, UPI or Card first.</p>}
          <Button size="lg" className="w-full" onClick={save} disabled={picked.length === 0 || missing} isLoading={complete.isPending}>
            Complete {picked.length} {picked.length === 1 ? 'order' : 'orders'} · {formatRupees(total)}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
