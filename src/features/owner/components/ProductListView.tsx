import { useMemo, useState } from 'react'
import { ChevronDown, Pencil, Star, Utensils } from 'lucide-react'
import { Switch } from '@/components/ui/switch'
import { formatCurrency } from '@/utils/format'
import { cn } from '@/utils/cn'
import { usePosFavourite, useProductCategories } from '../hooks/useProducts'
import type { Product } from '../productTypes'

const DOT: Record<string, string> = { veg: 'bg-success', non_veg: 'bg-danger', egg: 'bg-warning' }

interface Props {
  products: Product[]
  onEdit: (p: Product) => void
  onToggleVisible: (p: Product, v: boolean) => void
  onToggleStock: (p: Product, v: boolean) => void
  busy?: boolean
}

/** The menu as rows, grouped by category (tap a category to fold it). */
export function ProductListView({ products, onEdit, onToggleVisible, onToggleStock, busy }: Props) {
  const favourite = usePosFavourite()
  const { data: categories } = useProductCategories()
  const [closed, setClosed] = useState<Set<string>>(() => new Set())

  const groups = useMemo(() => {
    const map = new Map<string, Product[]>()
    for (const p of products) {
      const key = p.categoryName ?? 'No category'
      map.set(key, [...(map.get(key) ?? []), p])
    }
    // In the order set on the Categories tab; items without one come last.
    const order = (categories ?? []).map((c) => c.name)
    const at = (name: string) => (order.includes(name) ? order.indexOf(name) : order.length)
    return [...map.entries()].sort(([a], [b]) => at(a) - at(b))
  }, [products, categories])

  function fold(name: string) {
    setClosed((s) => {
      const next = new Set(s)
      if (next.has(name)) next.delete(name)
      else next.add(name)
      return next
    })
  }

  return (
    <div className="space-y-3">
      {groups.map(([name, items]) => {
        const open = !closed.has(name)
        const out = items.filter((p) => !p.inStock).length
        return (
          <section
            key={name}
            className="overflow-hidden rounded-2xl border border-border bg-surface"
          >
            <button
              type="button"
              onClick={() => fold(name)}
              className="flex w-full items-center justify-between gap-2 bg-surface-muted px-4 py-2.5 text-left"
            >
              <span className="font-semibold">
                {name} <span className="font-normal text-text-muted">({items.length})</span>
                {out > 0 && (
                  <span className="ml-2 text-xs font-medium text-danger">{out} sold out</span>
                )}
              </span>
              <ChevronDown
                className={cn('size-4 transition-transform', !open && '-rotate-90')}
                aria-hidden
              />
            </button>
            {open && (
              <>
                <div className="hidden grid-cols-[1fr_6rem_4.5rem_4.5rem_2.5rem_2.5rem] items-center gap-2 border-b border-border px-4 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-text-muted sm:grid">
                  <span>Item</span>
                  <span className="text-right">Price</span>
                  <span className="text-center">In stock</span>
                  <span className="text-center">Show</span>
                  <span className="text-center">POS</span>
                  <span />
                </div>
                <ul className="divide-y divide-border">
                  {items.map((p) => (
                    <li
                      key={p.id}
                      className={cn(
                        'grid grid-cols-[1fr_auto] items-center gap-x-2 gap-y-1.5 px-4 py-2 sm:grid-cols-[1fr_6rem_4.5rem_4.5rem_2.5rem_2.5rem]',
                        !p.isVisible && 'opacity-60',
                      )}
                    >
                      <span className="flex min-w-0 items-center gap-2">
                        <span className="mr-1 grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted text-text-muted">
                          {p.imageUrl ? (
                            <img src={p.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                          ) : (
                            <Utensils className="size-5" aria-hidden />
                          )}
                        </span>
                        {p.foodType && (
                          <span
                            className={cn('size-2.5 shrink-0 rounded-full', DOT[p.foodType])}
                            aria-label={p.foodType}
                          />
                        )}
                        <span className="truncate font-medium">{p.name}</span>
                      </span>
                      <span className="text-right font-semibold tabular-nums">
                        {formatCurrency(p.sellingPrice)}
                        {p.variants.length > 0 && (
                          <span className="block text-[10px] font-normal text-text-muted">
                            {p.variants.length} sizes
                          </span>
                        )}
                      </span>
                      <div className="col-span-2 flex items-center gap-4 sm:contents">
                        <span className="flex items-center gap-1.5 sm:justify-center">
                          <Switch
                            checked={p.inStock}
                            disabled={busy}
                            onCheckedChange={(v) => onToggleStock(p, v)}
                            aria-label={`${p.name} in stock`}
                          />
                          <span className="text-xs text-text-muted sm:hidden">In stock</span>
                        </span>
                        <span className="flex items-center gap-1.5 sm:justify-center">
                          <Switch
                            checked={p.isVisible}
                            disabled={busy}
                            onCheckedChange={(v) => onToggleVisible(p, v)}
                            aria-label={`Show ${p.name}`}
                          />
                          <span className="text-xs text-text-muted sm:hidden">Show</span>
                        </span>
                        <button
                          type="button"
                          onClick={() => favourite(p, !p.posFavourite)}
                          className="grid size-8 place-items-center rounded-lg hover:bg-surface-muted sm:justify-self-center"
                          aria-label={
                            p.posFavourite ? 'Remove from POS favourites' : 'Add to POS favourites'
                          }
                        >
                          <Star
                            className={cn(
                              'size-4',
                              p.posFavourite ? 'fill-warning text-warning' : 'text-text-muted',
                            )}
                          />
                        </button>
                        <button
                          type="button"
                          onClick={() => onEdit(p)}
                          className="ml-auto grid size-8 place-items-center rounded-lg text-primary hover:bg-surface-muted sm:ml-0 sm:justify-self-center"
                          aria-label={`Edit ${p.name}`}
                        >
                          <Pencil className="size-4" />
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              </>
            )}
          </section>
        )
      })}
    </div>
  )
}
