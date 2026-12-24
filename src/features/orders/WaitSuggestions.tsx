/**
 * "While you wait": the shop's picks on an order still being made. One tap
 * adds a dish to the same order; the kitchen gets a ticket straight away and
 * it is paid at the counter.
 */
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Coffee, Plus, Utensils } from 'lucide-react'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { customerOrderService, suggestionService, type Suggestion } from './customerOrderService'
import type { Order } from '@/features/owner/orderTypes'

export function WaitSuggestions({ order }: { order: Order }) {
  const qc = useQueryClient()
  const [busy, setBusy] = useState<string | null>(null)
  const { data } = useQuery({
    queryKey: ['order-wait-suggestions', order.id, order.items.length],
    queryFn: () => suggestionService.forOrder(order.id),
    staleTime: 120_000,
    retry: false,
  })
  const dishes = (data ?? []).filter((s): s is Extract<Suggestion, { kind: 'item' }> => s.kind === 'item')
  if (dishes.length === 0) return null

  async function add(s: (typeof dishes)[number]) {
    const p = s.product
    setBusy(p.id)
    try {
      await customerOrderService.addItems(order.id, [
        { type: 'product', id: p.id, quantity: 1, ...(p.variant ? { variant: p.variant.id, addons: [] } : {}) },
      ])
      toast.success(`${p.name} added to order ${order.token}. Pay for it at the counter.`)
      void qc.invalidateQueries({ queryKey: ['customer', 'orders'] })
      void qc.invalidateQueries({ queryKey: ['order-wait-suggestions', order.id] })
    } catch (e) {
      toast.error(e instanceof ApiError ? e.message : 'Could not add it. Please try again.')
    } finally {
      setBusy(null)
    }
  }

  return <WaitBox dishes={dishes} busy={busy} onAdd={(s) => void add(s)} />
}

/** How it looks: on the order, and in the preview in the shop's settings. */
export function WaitBox({
  dishes,
  busy,
  onAdd,
}: {
  dishes: Extract<Suggestion, { kind: 'item' }>[]
  /** The dish being added right now. */
  busy: string | null
  onAdd: (s: Extract<Suggestion, { kind: 'item' }>) => void
}) {
  return (
    <div className="min-w-0 space-y-2 rounded-xl border border-amber-300 bg-amber-50/70 p-2.5 dark:border-amber-700 dark:bg-amber-950/30">
      <p className="flex items-center gap-1.5 text-caption font-bold text-foreground">
        <Coffee className="size-4 text-amber-600" aria-hidden /> While you wait
      </p>
      <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
        {dishes.map((s) => (
          <li key={s.product.id} className="flex w-32 shrink-0 flex-col rounded-lg border border-border bg-white p-2 dark:bg-surface">
            <span className="mb-1.5 grid h-14 place-items-center overflow-hidden rounded-md bg-surface-muted">
              {s.product.imageUrl ? (
                <img src={s.product.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <Utensils className="size-4 text-text-muted" aria-hidden />
              )}
            </span>
            <p className="truncate text-caption font-semibold text-foreground">{s.product.name}</p>
            {s.product.variant && <p className="truncate text-[11px] text-text-muted">{s.product.variant.name}</p>}
            <div className="mt-auto flex items-center justify-between pt-1">
              <span className="text-caption font-bold">₹{s.product.price}</span>
              <button
                type="button"
                disabled={busy !== null}
                onClick={() => onAdd(s)}
                aria-label={`Add ${s.product.name} to this order`}
                className="inline-flex items-center gap-0.5 rounded-full bg-primary px-2 py-1 text-[11px] font-bold text-primary-foreground disabled:opacity-50"
              >
                <Plus className="size-3" aria-hidden /> {busy === s.product.id ? '…' : 'Add'}
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}
