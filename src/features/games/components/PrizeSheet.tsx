import { useMemo, useState } from 'react'
import { Check, Minus, Plus, Search, Utensils } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { formatRupees } from '@/features/wallet/coinMoney'
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { normalPrice, priceAt, prizeProblem } from '../prizeDraft'
import type { GameDish, PrizeDraft } from '../types'

const PERCENTS = [10, 20, 30, 50]
const START_PERCENT = 20

/** Make one prize: tap the dish (or 2 to 5 for a combo); the price comes by itself and can only be lowered. */
export function PrizeSheet({
  kind,
  menu,
  comboItems,
  onClose,
  onAdd,
}: {
  kind: PrizeDraft['kind']
  menu: GameDish[]
  comboItems: { min: number; max: number }
  onClose: () => void
  onAdd: (prize: PrizeDraft) => void
}) {
  const [items, setItems] = useState<PrizeDraft['items']>([])
  // Follows the dishes until the shop types a price of its own.
  const [percent, setPercent] = useState<number | null>(START_PERCENT)
  const [typed, setTyped] = useState('')
  const [search, setSearch] = useState('')
  const combo = kind === 'combo'

  const found = useMemo(() => {
    const words = search.trim().toLowerCase()
    return words
      ? menu.filter((d) => `${d.name} ${d.category ?? ''}`.toLowerCase().includes(words))
      : menu
  }, [menu, search])
  const { visible, hasMore, sentinelRef } = useProgressiveReveal(found, 24)

  const normal = normalPrice({ items }, menu) ?? 0
  const price = percent === null ? Number(typed) || 0 : normal > 0 ? priceAt(normal, percent) : 0
  const problem = prizeProblem({ kind, items, price }, menu, comboItems)

  function toggle(dish: GameDish) {
    const there = items.some((i) => i.productId === dish.productId)
    if (there) return setItems(items.filter((i) => i.productId !== dish.productId))
    if (!combo) return setItems([{ productId: dish.productId, quantity: 1 }])
    if (items.length >= comboItems.max)
      return void toast.info(`A combo can have up to ${comboItems.max} dishes`)
    setItems([...items, { productId: dish.productId, quantity: 1 }])
  }
  const count = (id: string, by: number) =>
    setItems(
      items.map((i) =>
        i.productId === id ? { ...i, quantity: Math.max(1, Math.min(9, i.quantity + by)) } : i,
      ),
    )

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full max-w-lg flex-col gap-0 p-0">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{combo ? 'Combo prize' : 'Dish prize'}</SheetTitle>
          <SheetDescription>
            {combo
              ? `Tap ${comboItems.min} to ${comboItems.max} dishes. Their price adds up by itself.`
              : 'Tap the dish the winner gets for less.'}
          </SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-3 overflow-y-auto px-5 py-4">
          <div className="relative">
            <Search
              className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              aria-hidden
            />
            <Input
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search your menu"
              aria-label="Search your menu"
              className="pl-9"
            />
          </div>
          <ul className="space-y-2">
            {visible.map((d) => {
              const item = items.find((i) => i.productId === d.productId)
              return (
                <li
                  key={d.productId}
                  className={cn(
                    'flex items-center gap-2 rounded-2xl border-2 pr-2',
                    item ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                  )}
                >
                  <button
                    type="button"
                    aria-pressed={Boolean(item)}
                    onClick={() => toggle(d)}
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
                    <span className="min-w-0">
                      <span className="line-clamp-2 text-caption font-bold leading-tight text-foreground">
                        {d.name}
                      </span>
                      <span className="text-caption text-text-secondary">
                        {d.mrp !== null && <s className="mr-1.5">MRP {formatRupees(d.mrp)}</s>}
                        {formatRupees(d.price)}
                      </span>
                    </span>
                  </button>
                  {combo && item && (
                    <span className="flex shrink-0 items-center rounded-full bg-surface">
                      <button
                        type="button"
                        aria-label={`One less ${d.name}`}
                        disabled={item.quantity <= 1}
                        onClick={() => count(d.productId, -1)}
                        className="grid size-10 place-items-center rounded-full disabled:opacity-40"
                      >
                        <Minus className="size-4" aria-hidden />
                      </button>
                      <b className="min-w-4 text-center text-caption tabular-nums">
                        {item.quantity}
                      </b>
                      <button
                        type="button"
                        aria-label={`One more ${d.name}`}
                        disabled={item.quantity >= 9}
                        onClick={() => count(d.productId, 1)}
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

        {/* The price stays in sight while dishes are picked. */}
        <SheetFooter className="block space-y-3 border-t border-border px-5 py-4">
          {items.length > 0 && (
            <>
              <div className="flex items-end justify-between gap-3">
                <div>
                  <p className="text-caption text-text-secondary">
                    {combo
                      ? `${items.length} ${items.length === 1 ? 'dish' : 'dishes'}, price today`
                      : 'Price today'}
                  </p>
                  <p className="text-title font-extrabold text-foreground">
                    {formatRupees(normal)}
                  </p>
                </div>
                <div className="w-36">
                  <Label htmlFor="prize-price">Winner pays (₹)</Label>
                  <Input
                    id="prize-price"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    max={Math.max(1, normal - 1)}
                    value={percent === null ? typed : price}
                    onChange={(e) => {
                      setPercent(null)
                      setTyped(e.target.value)
                    }}
                    className="text-body font-bold"
                  />
                </div>
              </div>
              <div className="grid grid-cols-4 gap-2" role="group" aria-label="Discount">
                {PERCENTS.map((p) => (
                  <button
                    key={p}
                    type="button"
                    aria-pressed={percent === p}
                    onClick={() => setPercent(p)}
                    className={cn(
                      'h-11 rounded-button border text-caption font-bold',
                      percent === p
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border-strong text-foreground',
                    )}
                  >
                    {p}% off
                  </button>
                ))}
              </div>
            </>
          )}
          <p
            className={cn(
              'text-caption font-semibold',
              problem ? 'text-text-secondary' : 'text-success',
            )}
            aria-live="polite"
          >
            {problem ??
              `The winner saves ${formatRupees(Math.round((normal - price) * 100) / 100)}. You still get ${formatRupees(price)}.`}
          </p>
          <Button
            fullWidth
            disabled={problem !== null}
            onClick={() => onAdd({ kind, items, price })}
          >
            Add this prize
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
