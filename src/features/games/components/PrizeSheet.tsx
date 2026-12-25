import { useState } from 'react'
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
import { DishPicker } from '@/features/owner/components/DishPicker'
import { formatRupees } from '@/features/wallet/coinMoney'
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
  const combo = kind === 'combo'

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
      <SheetContent side="right" className="flex w-full max-w-lg flex-col gap-0 p-0 sm:max-w-lg">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{combo ? 'Combo prize' : 'Dish prize'}</SheetTitle>
          <SheetDescription>
            {combo
              ? `Tap ${comboItems.min} to ${comboItems.max} dishes. Their price adds up by itself.`
              : 'Tap the dish the winner gets for less.'}
          </SheetDescription>
        </SheetHeader>

        <DishPicker
          menu={menu}
          picked={items}
          several={combo}
          onToggle={toggle}
          onCount={count}
          className="flex-1 px-4 pt-4 sm:px-5"
        />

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
