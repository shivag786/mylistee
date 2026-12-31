import { useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { AlertTriangle, CheckCircle2, Package, Plus, Utensils, X } from 'lucide-react'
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
import type { PublicOffer } from '@/features/businesses/publicTypes'
import type { GameDish } from '@/features/games/types'
import { COMBO_DISHES } from '@/features/owner/comboTypes'
import {
  NO_LIMITS,
  limitsProblem,
  limitsValues,
  type PrizeLimits,
} from '@/features/owner/prizeTime'
import { HOW_OFTEN, type HowOften } from '@/features/owner/spinBuilder'
import {
  LOW_PROFIT_SHARE,
  comboGiftPrize,
  comboPrize,
  comboStartPrice,
  dishPrice,
  fairOff,
  fairPercent,
  giftsFor,
  oftenFor,
  percentOf,
  sellable,
  spinPrize,
  type NewPrize,
  type PrizeParts,
  type SpinDraft,
  type SpinTarget,
  type SpinWin,
} from '@/features/owner/spinIdeas'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { wheelSlices } from '@/features/spinner/wheel'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { splitSizedId, type SizedProduct } from '@/features/owner/sizes'
import { DishPicker, type DishCount } from '../DishPicker'
import { GiftPicker } from '../GiftPicker'
import { SizeTag } from '../SizeTag'
import { PickSteps, PickedBar, focusSheet, type PickStep } from '../PickSteps'
import { GiveLine } from './SpinIdeas'
import { PrizeWhen } from './PrizeWhen'
import { rupees } from './growTime'

const SELECT =
  'h-12 w-full min-w-0 rounded-xl border border-border bg-surface px-2.5 text-caption font-semibold text-foreground outline-none focus-visible:border-primary focus-visible:ring-2 focus-visible:ring-primary/20'
const EMPTY: SpinDraft = { target: '', win: 'off', amount: '', gift: '', often: 'sometimes' }
const WIN_LABEL: Record<SpinWin, string> = { off: '₹ off', percent: '% off', free: 'Free item' }
const SAVED = 'Your combos'

const asDish = (p: SizedProduct): GameDish => ({
  productId: p.id,
  name: p.name,
  dishName: p.dishName,
  size: p.size,
  category: p.categoryName,
  imageUrl: p.imageUrl,
  mrp: null,
  price: dishPrice(p),
})

export type SpinPrizeOn = SpinTarget['kind']

interface SpinPrizeSheetProps {
  limits?: PrizeLimits
  /** What it opens on: one item, or a combo. */
  on: SpinPrizeOn
  /** An idea to change before it goes on the wheel. */
  start: SpinDraft | null
  /** A prize already on the wheel, being changed. */
  edit?: PrizeParts | null
  targets: SpinTarget[]
  /** The menu, every size on its own. */
  products: SizedProduct[]
  /** Prizes already on the wheel, for the preview. */
  onWheel: PublicOffer[]
  /** On the other step than the one it opened on; kept by the page, for Back. */
  turned: boolean
  onTurn: (turned: boolean) => void
  saving: boolean
  onSave: (prize: NewPrize, when: ReturnType<typeof limitsValues>, done: () => void) => void
  onClose: () => void
}

/**
 * Make a wheel prize on one screen: the menu on one side, what was picked with
 * its price and Save on the other; on a phone one after the other. On one item the shop
 * types ₹ or % off; for a combo it adds dishes and sets the price winners pay,
 * in ₹ or as % off.
 */
export function SpinPrizeSheet({
  limits: startLimits = NO_LIMITS,
  on: opensOn,
  start,
  edit = null,
  targets,
  products,
  onWheel,
  turned,
  onTurn,
  saving,
  onSave,
  onClose,
}: SpinPrizeSheetProps) {
  const [on, setOn] = useState(opensOn)
  // Something to change opens on its price, a new prize on the menu.
  const first: PickStep = edit || start ? 'price' : 'dishes'
  const step: PickStep = turned ? (first === 'price' ? 'dishes' : 'price') : first
  const go = (to: PickStep) => onTurn(to !== first)
  const [limits, setLimits] = useState(startLimits)
  const when = limitsProblem(limits) === null ? limitsValues(limits) : null
  const [draft, setDraft] = useState<SpinDraft>(edit?.draft ?? start ?? EMPTY)
  const [dishes, setDishes] = useState<DishCount[]>(edit?.dishes ?? [])
  // The amount off follows the dishes until the shop types one.
  const [typed, setTyped] = useState<string | null>(null)
  /** A combo: ₹ off, % off, or something free with it. */
  const [comboWin, setComboWin] = useState<SpinWin>(edit?.gift ? 'free' : 'off')
  const [comboGift, setComboGift] = useState(edit?.gift ?? '')
  /** The price a saved combo had, until the shop types a new amount. */
  const [keptPrice, setKeptPrice] = useState(Number(edit?.price) || null)
  const [comboOften, setComboOften] = useState<HowOften | null>(edit?.often ?? null)
  const [saved, setSaved] = useState(0)

  const menu = useMemo<GameDish[]>(() => {
    const own = products.filter(sellable).map(asDish)
    if (on === 'product') return own
    // A combo already on the menu can be the prize too.
    const ready = targets
      .filter((t) => t.kind === 'combo')
      .map((t) => ({
        productId: t.key,
        name: t.name,
        category: SAVED,
        imageUrl: t.imageUrl,
        mrp: null,
        price: t.price,
      }))
    return [...own, ...ready]
  }, [on, products, targets])

  const target = targets.find((t) => t.key === draft.target)
  const parts = dishes.flatMap((d) => {
    const dish = menu.find((m) => m.productId === d.productId)
    return dish ? [{ ...dish, quantity: d.quantity }] : []
  })
  const total = Math.round(parts.reduce((sum, p) => sum + p.price * p.quantity, 0) * 100) / 100
  const startPrice = parts.length >= COMBO_DISHES.min ? comboStartPrice(total) : null
  const gifts = target
    ? giftsFor(target, products)
    : parts.length >= COMBO_DISHES.min
      ? giftsFor(
          { price: total, contains: parts.map((p) => splitSizedId(p.productId).productId) },
          products,
        )
      : []
  const comboPercent = comboWin === 'percent'
  const comboInput =
    typed ??
    (startPrice === null
      ? ''
      : comboPercent
        ? String(Math.max(1, Math.round((1 - startPrice / total) * 100)))
        : String(Math.ceil(total - (keptPrice ?? startPrice))))
  // Winners pay whole rupees.
  const amountOk = Number.isInteger(Number(comboInput)) && Number(comboInput) > 0
  const price = !amountOk
    ? 0
    : Math.round(
        comboPercent
          ? total - percentOf(total, Number(comboInput))
          : total - Number(comboInput),
      )
  const freeItem = gifts.find((g) => g.id === (target ? draft.gift : comboGift))
  const often = target
    ? draft.often
    : (comboOften ??
      oftenFor(comboWin === 'free' ? (freeItem ? dishPrice(freeItem) : 0) : Math.max(0, total - price)))
  const prize = target
    ? spinPrize(draft, targets, products)
    : comboWin === 'free'
      ? comboGiftPrize(parts, freeItem, often)
      : comboPrize(parts, price, often)
  const exists =
    prize !== null && onWheel.some((p) => p.title.toLowerCase() === prize.title.toLowerCase())
  const any = Boolean(target) || parts.length > 0
  const canPrice = Boolean(target) || parts.length >= COMBO_DISHES.min

  function clear() {
    setDraft(EMPTY)
    setDishes([])
    setTyped(null)
    setKeptPrice(null)
    setComboWin('off')
    setComboGift('')
    setComboOften(null)
  }

  /** An item or a ready combo starts from a fair amount and a gift that fits it. */
  function pickTarget(key: string) {
    const next = targets.find((t) => t.key === key)
    if (!next || key === draft.target) return clear()
    const amount = fairOff(next)
    clear()
    setDraft({
      target: key,
      win: 'off',
      amount: String(amount),
      gift: '',
      often: oftenFor(amount),
    })
  }

  function toggle(dish: GameDish) {
    if (on === 'product') return pickTarget(`product:${dish.productId}`)
    if (dish.category === SAVED && targets.some((t) => t.key === dish.productId))
      return pickTarget(dish.productId)
    if (target) setDraft(EMPTY)
    if (dishes.some((d) => d.productId === dish.productId))
      return setDishes(dishes.filter((d) => d.productId !== dish.productId))
    if (dishes.length >= COMBO_DISHES.max)
      return void toast.info(`A combo can have up to ${COMBO_DISHES.max} dishes`)
    setDishes([...dishes, { productId: dish.productId, quantity: 1 }])
  }

  /** What one win costs the shop, to say how often it should come. */
  const costOf = (win: SpinWin, amount: string) =>
    win === 'percent' && target ? percentOf(target.price, Number(amount) || 0) : Number(amount) || 0

  function pickWin(win: SpinWin) {
    if (!target || win === draft.win) return
    const gift = gifts.find((g) => g.id === draft.gift)
    const amount = String(win === 'percent' ? fairPercent(target) : fairOff(target))
    setDraft({
      ...draft,
      win,
      amount,
      gift: gift?.id ?? '',
      often: oftenFor(win === 'free' && gift ? dishPrice(gift) : costOf(win, amount)),
    })
  }

  function save(more: boolean) {
    if (!prize || !when) return
    onSave(prize, when, () => {
      if (!more) return onClose()
      setSaved((n) => n + 1)
      clear()
      go('dishes')
    })
  }

  const picked: DishCount[] = target
    ? [{ productId: on === 'product' ? target.id : target.key, quantity: 1 }]
    : dishes

  const problem = !any
    ? null
    : target
      ? draft.win === 'free' && !prize
        ? 'Choose the free item.'
        : !prize
        ? `Type a whole number from 1 to ${draft.win === 'percent' ? 99 : Math.ceil(target.price) - 1}.`
        : null
      : parts.length < COMBO_DISHES.min
        ? `Add ${COMBO_DISHES.min - parts.length} more dish to make a combo.`
        : prize
          ? null
          : comboWin === 'free'
            ? 'Choose the free item.'
            : `Type a whole number from 1 to ${comboPercent ? 99 : Math.ceil(total) - 1}.`

  return (
    <Sheet open onOpenChange={(open) => !open && onClose()}>
      <SheetContent
        side="right"
        onOpenAutoFocus={focusSheet}
        className="flex h-dvh w-full max-w-5xl flex-col gap-0 p-0 outline-none sm:max-w-5xl"
      >
        <SheetHeader className="shrink-0 gap-2 border-b border-border px-4 py-3 sm:pl-5 md:flex-row md:pr-14 md:items-center md:justify-between">
          <div className="pr-10 md:pr-0">
            <SheetTitle>{edit ? 'Edit prize' : 'New prize'}</SheetTitle>
            <SheetDescription className="sr-only">
              Pick from your menu, set the price and save.
            </SheetDescription>
          </div>
          {/* What is being changed stays what it is: one item, or a combo. */}
          {!edit && !start && (
            <SegmentedControl<SpinPrizeOn>
              ariaLabel="Prize on"
              className={cn('grid w-full grid-cols-2 md:w-80', step === 'price' && 'max-md:hidden')}
              options={[
                { value: 'product', label: 'Single item' },
                { value: 'combo', label: 'Create combo' },
              ]}
              value={on}
              onChange={(next) => {
                setOn(next)
                clear()
              }}
            />
          )}
        </SheetHeader>
        <PickSteps step={step} canPrice={canPrice} onStep={go} className="md:hidden" />

        <div className="flex min-h-0 flex-1 flex-col md:flex-row">
          <DishPicker
            // Each kind starts at the top of the menu again.
            key={on}
            wide
            menu={menu}
            picked={picked}
            several={on === 'combo'}
            onToggle={toggle}
            onCount={(id, by) =>
              setDishes(
                dishes.map((d) =>
                  d.productId === id
                    ? { ...d, quantity: Math.max(1, Math.min(9, d.quantity + by)) }
                    : d,
                ),
              )
            }
            className={cn(
              'min-w-0 flex-1 px-4 pt-3 sm:px-5 md:pb-4',
              step === 'price' && 'max-md:hidden',
            )}
          />
          {step === 'dishes' && (
            <PickedBar
              names={target ? [target.name] : parts.map((p) => (p.quantity > 1 ? `${p.quantity}× ${p.name}` : p.name))}
              total={target?.price ?? total}
              hint={
                canPrice
                  ? ''
                  : on === 'product'
                    ? 'Tap the item to give money off on.'
                    : parts.length > 0
                      ? `Add ${COMBO_DISHES.min - parts.length} more dish to make a combo.`
                      : `Tap + on ${COMBO_DISHES.min} to ${COMBO_DISHES.max} dishes.`
              }
              canPrice={canPrice}
              onNext={() => go('price')}
              className="md:hidden"
            />
          )}

          <SheetFooter
            className={cn(
              'mt-0 flex min-h-0 flex-col gap-0 bg-surface p-0 max-md:flex-1 md:w-88 md:shrink-0 md:border-l md:border-border',
              step === 'dishes' && 'max-md:hidden',
            )}
          >
            <div className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-3 sm:px-5 md:py-4">
              <div className="hidden rounded-card bg-stage p-3 text-center text-white md:block">
                <SpinnerWheel
                  label={prize?.title ?? 'your prizes'}
                  slices={wheelSlices([
                    ...(prize && !exists
                      ? [
                          {
                            id: 'draft',
                            title: prize.title,
                            description: null,
                            type: prize.type,
                            typeLabel: '',
                            rewardValue: prize.rewardValue,
                            imageUrl: null,
                          },
                        ]
                      : []),
                    ...onWheel,
                  ])}
                  className="mx-auto w-full max-w-44"
                />
              </div>

              {!any ? (
                <p className="flex items-center gap-2 py-1 text-caption font-medium text-text-secondary">
                  {on === 'combo' ? (
                    <Package className="size-5 shrink-0 text-primary" aria-hidden />
                  ) : (
                    <Utensils className="size-5 shrink-0 text-primary" aria-hidden />
                  )}
                  {on === 'combo'
                    ? `Tap + on ${COMBO_DISHES.min} to ${COMBO_DISHES.max} dishes.`
                    : 'Tap the item to give money off on.'}
                </p>
              ) : (
                <>
                  {target ? (
                    <p className="line-clamp-2 text-body font-bold leading-tight text-foreground">
                      {target.name}
                    </p>
                  ) : (
                    <ul
                      aria-label="In this combo"
                      className="flex flex-wrap items-center gap-1.5"
                    >
                      <AnimatePresence initial={false} mode="popLayout">
                        {parts.map((p, i) => (
                          <motion.li
                            key={p.productId}
                            layout
                            initial={{ scale: 0.6, opacity: 0 }}
                            animate={{ scale: 1, opacity: 1 }}
                            exit={{ scale: 0.6, opacity: 0 }}
                            className="flex shrink-0 items-center gap-1.5"
                          >
                            {i > 0 && <Plus className="size-4 text-text-muted" aria-hidden />}
                            <span className="flex h-9 items-center gap-1 rounded-full bg-primary-soft pl-3 text-caption font-semibold text-foreground">
                              <span className="max-w-36 truncate">
                                {p.quantity > 1 && `${p.quantity}× `}
                                {p.dishName ?? p.name}
                              </span>
                              <SizeTag size={p.size} />
                              <button
                                type="button"
                                aria-label={`Remove ${p.name}`}
                                onClick={() => {
                                  toggle(p)
                                  // Nothing left to price: back to the menu.
                                  if (parts.length === 1) go('dishes')
                                }}
                                className="grid size-9 place-items-center rounded-full text-text-secondary"
                              >
                                <X className="size-4" aria-hidden />
                              </button>
                            </span>
                          </motion.li>
                        ))}
                      </AnimatePresence>
                    </ul>
                  )}

                  <SegmentedControl<SpinWin>
                    ariaLabel="What do they win?"
                    size="sm"
                    className="grid w-full grid-cols-3"
                    options={(['percent', 'off', 'free'] as const).map((value) => ({
                      value,
                      label: WIN_LABEL[value],
                    }))}
                    value={target ? draft.win : comboWin}
                    onChange={(win) => {
                      if (target) return pickWin(win)
                      setComboWin(win)
                      setTyped(null)
                    }}
                  />
                  {(target ? draft.win : comboWin) === 'free' && (
                    <GiftPicker
                      gifts={gifts.map(asDish)}
                      value={(target ? draft.gift : comboGift) || null}
                      onPick={(id) => {
                        if (!target) return setComboGift(id)
                        const gift = gifts.find((g) => g.id === id)
                        setDraft({
                          ...draft,
                          gift: id,
                          often: gift ? oftenFor(dishPrice(gift)) : draft.often,
                        })
                      }}
                    />
                  )}

                  <div className="grid grid-cols-[auto_1fr_1fr] items-end gap-3 md:grid-cols-2">
                    <div className="md:col-span-2 md:flex md:items-baseline md:justify-between">
                      <p className="text-caption text-text-secondary">Main price</p>
                      <p className="flex h-11 items-center text-title font-extrabold tabular-nums text-foreground md:h-auto">
                        {rupees(target?.price ?? total)}
                      </p>
                    </div>
                    {(target ? draft.win : comboWin) !== 'free' && (
                      <div className="min-w-0 space-y-1">
                        <Label htmlFor="spin-price">
                          {WIN_LABEL[target ? draft.win : comboWin]}
                        </Label>
                        <Input
                          id="spin-price"
                          type="number"
                          inputMode="numeric"
                          min={1}
                          step={1}
                          placeholder={(target ? draft.win === 'percent' : comboPercent) ? '%' : '₹'}
                          className="text-body font-bold"
                          value={target ? draft.amount : comboInput}
                          onChange={(e) =>
                            target
                              ? setDraft({
                                  ...draft,
                                  amount: e.target.value,
                                  often: oftenFor(costOf(draft.win, e.target.value)),
                                })
                              : setTyped(e.target.value)
                          }
                        />
                      </div>
                    )}
                    <div className="min-w-0 space-y-1">
                      <Label htmlFor="spin-often">Comes</Label>
                      <select
                        id="spin-often"
                        className={SELECT}
                        value={often}
                        onChange={(e) => {
                          const next = e.target.value as HowOften
                          if (target) setDraft({ ...draft, often: next })
                          else setComboOften(next)
                        }}
                      >
                        {(Object.keys(HOW_OFTEN) as HowOften[]).map((h) => (
                          <option key={h} value={h}>
                            {HOW_OFTEN[h].label}
                          </option>
                        ))}
                      </select>
                    </div>
                  </div>

                  <div aria-live="polite" className="space-y-1">
                    {problem ? (
                      <p className="text-caption font-medium text-destructive">{problem}</p>
                    ) : (
                      prize && (target || prize.gift) && <GiveLine prize={prize} />
                    )}
                    {prize && prize.share > LOW_PROFIT_SHARE && (
                      <p className="flex items-start gap-1.5 text-small font-semibold text-destructive">
                        <AlertTriangle className="mt-0.5 size-4 shrink-0" aria-hidden />
                        Careful: you give away {prize.share}% of the full price.
                      </p>
                    )}
                    {!target && !problem && !prize?.gift && (
                      <p className="text-small text-text-secondary">
                        Whoever wins this can buy the combo from you for{' '}
                        <b className="text-foreground">{rupees(prize?.pays)}</b> instead of{' '}
                        {rupees(total)}. It is not added to your menu.
                      </p>
                    )}
                    {exists && (
                      <p className="text-caption font-medium text-destructive">
                        This prize is already on the wheel.
                      </p>
                    )}
                  </div>
                  <PrizeWhen limits={limits} onLimits={setLimits} />
                </>
              )}
            </div>

            <div className="shrink-0 space-y-2 border-t border-border px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5">
              {saved > 0 && (
                <p
                  role="status"
                  className="flex items-center gap-1.5 text-caption font-semibold text-success"
                >
                  <CheckCircle2 className="size-4" aria-hidden /> {saved}{' '}
                  {saved === 1 ? 'prize' : 'prizes'} saved
                </p>
              )}
              <div
                className={cn(
                  'grid gap-2 md:grid-cols-2',
                  edit ? 'grid-cols-2' : 'grid-cols-[auto_1fr_auto]',
                )}
              >
                <Button
                  variant="ghost"
                  size="md"
                  className={cn('px-3 text-caption md:order-2', edit && 'md:col-span-2')}
                  onClick={onClose}
                >
                  {saved > 0 && !any ? 'Done' : 'Cancel'}
                </Button>
                {!edit && (
                  <Button
                    variant="outline"
                    size="md"
                    className="whitespace-nowrap px-2 text-caption md:order-3"
                    disabled={!prize || !when || exists || saving}
                    onClick={() => save(true)}
                  >
                    Save &amp; add more
                  </Button>
                )}
                <Button
                  size="md"
                  className="px-5 md:order-1 md:col-span-2"
                  disabled={!prize || !when || exists}
                  isLoading={saving}
                  onClick={() => save(false)}
                >
                  Save
                </Button>
              </div>
            </div>
          </SheetFooter>
        </div>
      </SheetContent>
    </Sheet>
  )
}
