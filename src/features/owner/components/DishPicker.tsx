import { useMemo, useState } from 'react'
import { Check, Minus, Plus, Search, Utensils } from 'lucide-react'
import { Input } from '@/components/ui/input'
import type { GameDish } from '@/features/games/types'
import { formatRupees } from '@/features/wallet/coinMoney'
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal'
import { cn } from '@/utils/cn'
import { SizeTag } from './SizeTag'

export interface DishCount {
  productId: string
  quantity: number
}

interface DishPickerProps {
  menu: GameDish[]
  picked: DishCount[]
  /** Several can be picked, each with a quantity; off = one dish. */
  several: boolean
  onToggle: (dish: GameDish) => void
  onCount: (productId: string, by: number) => void
  /** Two columns where there is room for them. */
  wide?: boolean
  className?: string
}

const ALL = ''

/** Pick dishes from the menu: search on top, categories under it, the dishes scroll alone. */
export function DishPicker({
  menu,
  picked,
  several,
  onToggle,
  onCount,
  wide = false,
  className,
}: DishPickerProps) {
  const [search, setSearch] = useState('')
  const [category, setCategory] = useState(ALL)
  const categories = useMemo(
    () => [...new Set(menu.flatMap((d) => (d.category ? [d.category] : [])))],
    [menu],
  )
  const words = search.trim().toLowerCase()
  const found = useMemo(
    () =>
      menu.filter((d) =>
        // A search looks through the whole menu, whatever category is open.
        words
          ? `${d.name} ${d.category ?? ''}`.toLowerCase().includes(words)
          : category === ALL || d.category === category,
      ),
    [menu, words, category],
  )
  const { visible, hasMore, sentinelRef } = useProgressiveReveal(found, 24)

  return (
    <div className={cn('flex min-h-0 flex-col gap-3', className)}>
      <div className="relative shrink-0">
        <Search
          className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          aria-hidden
        />
        <Input
          type="search"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search your menu"
          aria-label="Search your menu"
          className="pl-9"
        />
      </div>
      {categories.length > 1 && !words && (
        <div
          role="group"
          aria-label="Categories"
          className="-mx-4 flex shrink-0 gap-2 overflow-x-auto px-4 [scrollbar-width:none] sm:-mx-5 sm:px-5 md:flex-wrap md:overflow-visible"
        >
          {[ALL, ...categories].map((c) => (
            <button
              key={c}
              type="button"
              aria-pressed={category === c}
              onClick={() => setCategory(c)}
              className={cn(
                'h-10 shrink-0 whitespace-nowrap rounded-full border px-4 text-caption font-semibold outline-none focus-visible:ring-2 focus-visible:ring-primary/40',
                category === c
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface text-foreground',
              )}
            >
              {c || 'All'}
            </button>
          ))}
        </div>
      )}
      <div className="-mx-1 min-h-0 flex-1 overflow-y-auto overscroll-contain px-1 pb-1">
        <ul className={cn('grid gap-2', wide && 'lg:grid-cols-2')}>
          {visible.map((d) => {
            const item = picked.find((i) => i.productId === d.productId)
            return (
              <li
                key={d.productId}
                className={cn(
                  'flex min-w-0 items-center gap-2 rounded-2xl border-2 pr-2',
                  item ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                )}
              >
                <button
                  type="button"
                  aria-pressed={Boolean(item)}
                  onClick={() => onToggle(d)}
                  className="flex min-h-16 min-w-0 flex-1 items-center gap-3 rounded-2xl p-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
                >
                  <span className="relative grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted text-text-muted">
                    {d.imageUrl ? (
                      <img
                        src={d.imageUrl}
                        alt=""
                        loading="lazy"
                        className="size-full object-cover"
                      />
                    ) : (
                      <Utensils className="size-5" aria-hidden />
                    )}
                    {item && (
                      <span className="absolute inset-0 grid place-items-center bg-primary/75 text-primary-foreground">
                        <Check className="size-6" aria-hidden />
                      </span>
                    )}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="line-clamp-2 text-caption font-bold leading-tight text-foreground">
                      {d.dishName ?? d.name} <SizeTag size={d.size} className="align-middle" />
                    </span>
                    <span className="text-caption text-text-secondary">
                      {d.mrp !== null && <s className="mr-1.5">MRP {formatRupees(d.mrp)}</s>}
                      {formatRupees(d.price)}
                    </span>
                  </span>
                  {several && !item && (
                    <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary-soft text-primary">
                      <Plus className="size-5" aria-hidden />
                    </span>
                  )}
                </button>
                {several && item && (
                  <span className="flex shrink-0 items-center rounded-full bg-surface">
                    <button
                      type="button"
                      aria-label={`One less ${d.name}`}
                      onClick={() => (item.quantity <= 1 ? onToggle(d) : onCount(d.productId, -1))}
                      className="grid size-10 place-items-center rounded-full"
                    >
                      <Minus className="size-4" aria-hidden />
                    </button>
                    <b className="min-w-4 text-center text-caption tabular-nums">{item.quantity}</b>
                    <button
                      type="button"
                      aria-label={`One more ${d.name}`}
                      disabled={item.quantity >= 9}
                      onClick={() => onCount(d.productId, 1)}
                      className="grid size-10 place-items-center rounded-full disabled:opacity-40"
                    >
                      <Plus className="size-4" aria-hidden />
                    </button>
                  </span>
                )}
              </li>
            )
          })}
        </ul>
        {hasMore && <div ref={sentinelRef} className="h-8" />}
        {found.length === 0 && (
          <p className="py-6 text-center text-caption text-text-secondary">
            {menu.length === 0 ? 'Add dishes to your menu first.' : 'No dish with this name.'}
          </p>
        )}
      </div>
    </div>
  )
}
