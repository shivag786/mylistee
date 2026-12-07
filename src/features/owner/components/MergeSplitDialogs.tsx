import { useState } from 'react'
import { Armchair, Minus, Plus } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { useMergeOrder, useSplitOrder } from '@/features/owner/hooks/useOrders'
import type { Order } from '@/features/owner/orderTypes'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const itemCount = (n: number) => (n === 1 ? '1 item' : `${n} items`)
const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)

/** Tables joined: this bill's items move into another open bill. */
export function MergeBillDialog({ order, openBills, onClose }: { order: Order; openBills: Order[]; onClose: () => void }) {
  const merge = useMergeOrder()
  const [into, setInto] = useState<string | null>(null)

  function save() {
    if (!into) return
    merge.mutate(
      { id: order.id, into },
      {
        onSuccess: (o) => {
          toast.success(`Merged into #${o.token} · ${money(o.total)}`)
          onClose()
        },
        onError: fail,
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Merge #{order.token} into…</DialogTitle>
          <DialogDescription>
            {itemCount(order.items.reduce((s, i) => s + i.quantity, 0))} ({money(order.total)}) join the bill you pick. This bill then closes.
          </DialogDescription>
        </DialogHeader>
        <ul className="space-y-2" role="radiogroup" aria-label="Bill to merge into">
          {openBills.map((b) => (
            <li key={b.id}>
              <button
                type="button"
                role="radio"
                aria-checked={into === b.id}
                onClick={() => setInto(b.id)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-2xl border-2 px-3 py-2 text-left',
                  into === b.id ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface-muted',
                )}
              >
                <Armchair className="size-5 shrink-0 text-primary" aria-hidden />
                <span className="min-w-0 flex-1">
                  <span className="block text-body font-bold text-foreground">
                    {b.tableLabel ? `Table ${b.tableLabel}` : b.serviceLabel} · #{b.token}
                  </span>
                  <span className="block truncate text-small text-text-secondary">
                    {b.items.map((i) => `${i.quantity}× ${i.name}`).join(', ')}
                  </span>
                </span>
                <span className="text-caption font-bold text-foreground">{money(b.total)}</span>
              </button>
            </li>
          ))}
        </ul>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={!into} isLoading={merge.isPending}>
            Merge bills
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** Some items move to a new bill at the same table, so two people pay apart. */
export function SplitBillDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const split = useSplitOrder()
  const [move, setMove] = useState<Record<number, number>>({})
  const lines = order.items.filter((i) => i.id !== undefined)
  const moving = Object.values(move).reduce((s, q) => s + q, 0)
  const total = lines.reduce((s, l) => s + l.quantity, 0)
  const newAmount = lines.reduce((s, l) => s + l.unitPrice * (move[l.id!] ?? 0), 0)

  function step(id: number, by: number, max: number) {
    setMove((m) => ({ ...m, [id]: Math.min(max, Math.max(0, (m[id] ?? 0) + by)) }))
  }

  function save() {
    const items = Object.fromEntries(Object.entries(move).filter(([, q]) => q > 0))
    split.mutate(
      { id: order.id, items },
      {
        onSuccess: ({ newOrder }) => {
          toast.success(`New bill #${newOrder.token} · ${money(newOrder.total)}`)
          onClose()
        },
        onError: fail,
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Split bill #{order.token}</DialogTitle>
          <DialogDescription>Pick what goes on the new bill. It stays at the same table and is paid on its own.</DialogDescription>
        </DialogHeader>
        <ul className="space-y-2">
          {lines.map((l) => (
            <li key={l.id} className="flex items-center gap-2 rounded-xl border border-border p-2">
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-semibold text-foreground">
                  {l.quantity}× {l.name}
                </span>
                <span className="text-small text-text-secondary">{money(l.unitPrice)} each</span>
              </span>
              <span className="flex items-center rounded-lg border border-primary">
                <button type="button" aria-label={`One less ${l.name} on the new bill`} onClick={() => step(l.id!, -1, l.quantity)} className="grid size-9 place-items-center text-primary">
                  <Minus className="size-4" />
                </button>
                <span className="w-7 text-center text-caption font-bold" aria-live="polite">
                  {move[l.id!] ?? 0}
                </span>
                <button type="button" aria-label={`One more ${l.name} on the new bill`} onClick={() => step(l.id!, 1, l.quantity)} className="grid size-9 place-items-center text-primary">
                  <Plus className="size-4" />
                </button>
              </span>
            </li>
          ))}
        </ul>
        <p className="text-caption text-text-secondary">
          New bill: <span className="font-bold text-foreground">{itemCount(moving)} · about {money(newAmount)}</span>
        </p>
        <DialogFooter>
          <Button variant="outline" onClick={onClose}>
            Cancel
          </Button>
          <Button onClick={save} disabled={moving === 0 || moving >= total} isLoading={split.isPending}>
            Make new bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
