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
import {
  PickSteps,
  PickedBar,
  focusSheet,
  type PickStep,
} from '@/features/owner/components/PickSteps'
import { PrizeWhen } from '@/features/owner/components/grow/PrizeWhen'
import { NO_LIMITS, limitsProblem, type PrizeLimits } from '@/features/owner/prizeTime'
import { formatRupees } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { normalPrice, priceAt, prizeProblem } from '../prizeDraft'
import type { GameDish, PrizeDraft } from '../types'

const PERCENTS = [10, 20, 30, 50]
const START_PERCENT = 20

/**
 * Make one prize in two steps: tap the dish (or 2 to 5 for a combo), then its price,
 * which comes by itself and can only be lowered.
 */
export function PrizeSheet({
  kind,
  at,
  place,
  start = null,
  menu,
  comboItems,
  turned,
  onTurn,
  onClose,
  onAdd,
}: {
  kind: PrizeDraft['kind']
  /** The layers it is won at; null = by finishing the game. */
  at: number | null
  /** "At 5 layers", in words. */
  place: string
  /** A prize to change. */
  start?: PrizeDraft | null
  menu: GameDish[]
  comboItems: { min: number; max: number }
  /** On the other step than the one it opened on; kept by the page, for Back. */
  turned: boolean
  onTurn: (turned: boolean) => void
  onClose: () => void
  onAdd: (prize: PrizeDraft) => void
}) {
  const [items, setItems] = useState<PrizeDraft['items']>(start?.items ?? [])
  const [limits, setLimits] = useState<PrizeLimits>(start ?? NO_LIMITS)
  // Follows the dishes until the shop types a price of its own.
  const [percent, setPercent] = useState<number | null>(start ? null : START_PERCENT)
  const [typed, setTyped] = useState(start ? String(start.price) : '')
  const combo = kind === 'combo'
  // One to change opens on its price, a new one on the menu.
  const first: PickStep = start ? 'price' : 'dishes'
  const step: PickStep = turned ? (first === 'price' ? 'dishes' : 'price') : first
  const go = (to: PickStep) => onTurn(to !== first)

  const normal = normalPrice({ items }, menu) ?? 0
  const price = percent === null ? Number(typed) || 0 : normal > 0 ? priceAt(normal, percent) : 0
  const prize: PrizeDraft = {
    kind,
    items,
    price,
    at,
    from: limits.from,
    to: limits.to,
    perDay: limits.perDay,
  }
  const names = items.flatMap((i) => {
    const dish = menu.find((d) => d.productId === i.productId)
    return dish ? [i.quantity > 1 ? `${i.quantity}× ${dish.name}` : dish.name] : []
  })
  const least = combo ? comboItems.min : 1
  const canPrice = names.length >= least
  const problem = prizeProblem(prize, menu, comboItems) ?? limitsProblem(limits)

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
      <SheetContent
        side="right"
        onOpenAutoFocus={focusSheet}
        className="flex w-full max-w-lg flex-col gap-0 p-0 outline-none sm:max-w-lg"
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>
            {combo ? 'Combo prize' : 'Dish prize'} · {place}
          </SheetTitle>
          <SheetDescription>
            {combo
              ? `Tap ${comboItems.min} to ${comboItems.max} dishes. Their price adds up by itself.`
              : 'Tap the dish the winner gets for less.'}
          </SheetDescription>
        </SheetHeader>
        <PickSteps step={step} canPrice={canPrice} onStep={go} />

        <DishPicker
          menu={menu}
          picked={items}
          several={combo}
          onToggle={toggle}
          onCount={count}
          className={cn('flex-1 px-4 pt-4 sm:px-5', step === 'price' && 'hidden')}
        />
        {step === 'dishes' && (
          <PickedBar
            names={names}
            total={normal}
            hint={
              canPrice
                ? ''
                : names.length > 0
                  ? `Add ${least - names.length} more dish to make a combo.`
                  : combo
                    ? `Tap ${comboItems.min} to ${comboItems.max} dishes.`
                    : 'Tap the dish the winner gets for less.'
            }
            canPrice={canPrice}
            onNext={() => go('price')}
          />
        )}

        <SheetFooter
          className={cn(
            'mt-0 block min-h-0 flex-1 space-y-4 overflow-y-auto px-5 py-4',
            step === 'dishes' && 'hidden',
          )}
        >
          {items.length > 0 && (
            <>
              <p className="break-words text-body font-bold leading-tight text-foreground">
                {names.join(' + ')}
              </p>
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
              <PrizeWhen limits={limits} onLimits={setLimits} />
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
            onClick={() => onAdd(prize)}
          >
            {start ? 'Save' : 'Add this prize'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}
