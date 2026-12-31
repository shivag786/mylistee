import { useState } from 'react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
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
import { GiftPicker } from '@/features/owner/components/GiftPicker'
import {
  PickSteps,
  PickedBar,
  focusSheet,
  type PickStep,
} from '@/features/owner/components/PickSteps'
import { PrizeWhen } from '@/features/owner/components/grow/PrizeWhen'
import { splitSizedId } from '@/features/owner/sizes'
import { NO_LIMITS, limitsProblem, type PrizeLimits } from '@/features/owner/prizeTime'
import { formatRupees } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { normalPrice, priceAt, prizeProblem } from '../prizeDraft'
import type { GameDish, PrizeDraft } from '../types'

const PERCENTS = [10, 20, 30, 50]
const START_PERCENT = 20

/** What the winner gets: money off, or one more item free. */
type Way = 'percent' | 'off' | 'free'
const WAYS: { value: Way; label: string }[] = [
  { value: 'percent', label: '% off' },
  { value: 'off', label: '₹ off' },
  { value: 'free', label: 'Free item' },
]

/**
 * Make one prize in two steps: tap the dish (or 2 to 5 for a combo), then % off, ₹ off
 * or one more item free with it.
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
  const [way, setWay] = useState<Way>(start ? 'off' : 'percent')
  const [percent, setPercent] = useState(String(START_PERCENT))
  /** ₹ off as typed; until then a saved prize keeps its price, a new one starts fair. */
  const [typed, setTyped] = useState<string | null>(null)
  const [gift, setGift] = useState<string | null>(null)
  const combo = kind === 'combo'
  // One to change opens on its price, a new one on the menu.
  const first: PickStep = start ? 'price' : 'dishes'
  const step: PickStep = turned ? (first === 'price' ? 'dishes' : 'price') : first
  const go = (to: PickStep) => onTurn(to !== first)

  const normal = normalPrice({ items }, menu) ?? 0
  const off =
    typed ??
    (normal > 0
      ? String(Math.round((normal - (start?.price ?? priceAt(normal, START_PERCENT))) * 100) / 100)
      : '')
  const inside = items.map((i) => splitSizedId(i.productId).productId)
  // One more item, paid for by the shop: the winner pays only for the others.
  const gifts = menu
    .filter((d) => d.price < normal && !inside.includes(splitSizedId(d.productId).productId))
    .sort((a, b) => a.price - b.price)
  const free = way === 'free' ? gifts.find((g) => g.productId === gift) : undefined
  const percentOk = Number.isInteger(Number(percent)) && Number(percent) > 0 && Number(percent) < 100
  const price =
    way === 'free'
      ? normal
      : way === 'percent'
        ? normal > 0 && percentOk
          ? priceAt(normal, Number(percent))
          : 0
        : Number(off) > 0
          ? Math.round((normal - Number(off)) * 100) / 100
          : 0
  const prize: PrizeDraft = {
    kind: free ? 'combo' : kind,
    items: free ? [...items, { productId: free.productId, quantity: 1 }] : items,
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
  const problem =
    (way === 'free' && !free
      ? items.length >= comboItems.max
        ? `A prize can have ${comboItems.max} items. Take one out to give another free.`
        : 'Choose the free item.'
      : way === 'percent' && !percentOk
        ? 'Type a whole number from 1 to 99.'
        : way === 'off' && price < 1
          ? `Type how much off, less than ${formatRupees(normal)}.`
          : prizeProblem(prize, menu, comboItems)) ?? limitsProblem(limits)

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
                <div className="text-right">
                  <p className="text-caption text-text-secondary">Winner pays</p>
                  <p className="text-title font-extrabold text-success">{formatRupees(price)}</p>
                </div>
              </div>
              <SegmentedControl<Way>
                ariaLabel="What do they win?"
                className="grid w-full grid-cols-3"
                options={WAYS}
                value={way}
                onChange={setWay}
              />
              {way === 'percent' && (
                <div className="grid grid-cols-5 gap-2" role="group" aria-label="Discount">
                  {PERCENTS.map((p) => (
                    <button
                      key={p}
                      type="button"
                      aria-pressed={percent === String(p)}
                      onClick={() => setPercent(String(p))}
                      className={cn(
                        'h-12 rounded-button border text-caption font-bold',
                        percent === String(p)
                          ? 'border-primary bg-primary text-primary-foreground'
                          : 'border-border-strong text-foreground',
                      )}
                    >
                      {p}%
                    </button>
                  ))}
                  <Input
                    type="number"
                    inputMode="numeric"
                    min={1}
                    max={99}
                    aria-label="Percent off"
                    placeholder="%"
                    value={percent}
                    onChange={(e) => setPercent(e.target.value)}
                    className="px-2 text-center text-body font-bold"
                  />
                </div>
              )}
              {way === 'off' && (
                <div className="w-40">
                  <Label htmlFor="prize-off">₹ off</Label>
                  <Input
                    id="prize-off"
                    type="number"
                    inputMode="decimal"
                    min={1}
                    value={off}
                    onChange={(e) => setTyped(e.target.value)}
                    className="text-body font-bold"
                  />
                </div>
              )}
              {way === 'free' && items.length < comboItems.max && (
                <GiftPicker gifts={gifts} value={gift} onPick={setGift} />
              )}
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
              (free
                ? `The winner gets ${free.name} free, worth ${formatRupees(free.price)}. You still get ${formatRupees(price)}.`
                : `The winner saves ${formatRupees(Math.round((normal - price) * 100) / 100)}. You still get ${formatRupees(price)}.`)}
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
