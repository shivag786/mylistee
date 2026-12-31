import { useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus, Minus, X, Check, Utensils, ShoppingBasket, Timer, ChevronDown } from 'lucide-react'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ImageCropField } from '@/components/forms/ImageCropField'
import { Spinner } from '@/components/feedback/Spinner'
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal'
import { useProducts, useProductCategories } from '../hooks/useProducts'
import { useComboActions } from '../hooks/useCombos'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { cn } from '@/utils/cn'
import { COMBO_DISHES, type Combo, type ComboFormValues } from '../comboTypes'
import { bySize, sizedId, splitSizedId, type SizedProduct } from '../sizes'
import { GiftPicker } from './GiftPicker'
import { SizeTag } from './SizeTag'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'

/** How the combo is priced: a price of its own, money off, or one more item free. */
type PriceWay = 'price' | 'percent' | 'off' | 'free'
const PRICE_WAYS: { value: PriceWay; label: string }[] = [
  { value: 'percent', label: '% off' },
  { value: 'off', label: '₹ off' },
  { value: 'free', label: 'Free item' },
  { value: 'price', label: 'My price' },
]

interface Picked {
  /** The dish, or the dish and its size (sizes.ts). */
  productId: string
  name: string
  imageUrl: string | null
  sellingPrice: number
  quantity: number
}

interface ComboBuilderProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  combo: Combo | null
}

const { min: MIN, max: MAX } = COMBO_DISHES

/** How long a combo runs — chips instead of a date picker, so it's one tap. */
type Duration = 'keep' | 'today' | '1d' | '2d' | '3d' | '7d' | 'always'

const DURATIONS: { value: Exclude<Duration, 'keep'>; label: string }[] = [
  { value: 'today', label: 'Till tonight' },
  { value: '1d', label: '1 day' },
  { value: '2d', label: '2 days' },
  { value: '3d', label: '3 days' },
  { value: '7d', label: '7 days' },
  { value: 'always', label: 'Always' },
]

/** The end time a chip stands for, as ISO; null = no end. */
function endFor(duration: Exclude<Duration, 'keep'>): string | null {
  const now = new Date()
  if (duration === 'always') return null
  if (duration === 'today') {
    const end = new Date(now)
    end.setHours(23, 59, 59, 0)
    return end.toISOString()
  }
  const days = Number(duration.replace('d', ''))
  return new Date(now.getTime() + days * 86_400_000).toISOString()
}

/** The line under the chips saying what the choice means. */
function durationHint(duration: Duration, currentEnd: string | null): string {
  if (duration === 'keep') {
    if (!currentEnd) return 'Runs until you turn it off.'
    const over = new Date(currentEnd).getTime() <= Date.now()
    return `${over ? 'Ended' : 'Ends'} ${formatEnd(currentEnd)}.${over ? ' Pick a chip to run it again.' : ''}`
  }
  const end = endFor(duration)
  return end ? `Customers see a countdown. It hides itself at ${formatEnd(end)}.` : 'Runs until you turn it off.'
}

/** "14 Oct, 11:59 PM" */
function formatEnd(iso: string): string {
  return new Intl.DateTimeFormat('en-IN', {
    day: 'numeric',
    month: 'short',
    hour: 'numeric',
    minute: '2-digit',
  }).format(new Date(iso))
}

/**
 * Combo Builder (Phase 7.3) — tap 2–5 products (they pop into the basket), set
 * a price and how long it runs. The name is optional (built from the items);
 * the rarer extras sit under "More options". Totals + savings update live.
 */
export function ComboBuilder({ open, onOpenChange, combo }: ComboBuilderProps) {
  const reduce = useReducedMotion()
  const { data: products } = useProducts()
  const { data: sections } = useProductCategories()
  const { create, update } = useComboActions()
  const isEdit = combo !== null

  const [sectionId, setSectionId] = useState<string>('all')
  const didDefaultSection = useRef(false)
  const [picked, setPicked] = useState<Picked[]>([])
  const [name, setName] = useState('')
  const [way, setWay] = useState<PriceWay>('percent')
  /** What was typed for `way`: the price, % or ₹ off. */
  const [amount, setAmount] = useState('')
  const [giftId, setGiftId] = useState<string | null>(null)
  const [coins, setCoins] = useState('')
  const [walletCoins, setWalletCoins] = useState(false)
  const [coinsAccepted, setCoinsAccepted] = useState('')
  const [coupon, setCoupon] = useState('')
  const [bonus, setBonus] = useState('')
  const [image, setImage] = useState<File | null>(null)
  const [visible, setVisible] = useState(true)
  const [duration, setDuration] = useState<Duration>('always')
  const [showMore, setShowMore] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!open) return
    setName(combo?.name ?? '')
    setWay(combo ? 'price' : 'percent')
    setAmount(combo ? String(combo.comboPrice) : '')
    setGiftId(null)
    setCoins(combo?.coinsEarned != null ? String(combo.coinsEarned) : '')
    setWalletCoins(combo?.walletCoinsAccepted ?? false)
    setCoinsAccepted(combo?.coinsAccepted ? String(combo.coinsAccepted) : '')
    setCoupon(combo?.nextVisitCoupon ?? '')
    setBonus(combo?.bonusReward ?? '')
    setImage(null)
    setVisible(combo?.isVisible ?? true)
    // An existing end date stays as it is unless the owner picks a new chip.
    setDuration(combo?.endsAt ? 'keep' : 'always')
    // Open the extras straight away when this combo already uses one.
    setShowMore(Boolean(combo && (combo.coinsEarned || combo.walletCoinsAccepted || combo.nextVisitCoupon || combo.bonusReward)))
    setError(null)
    setPicked(
      combo
        ? combo.items.map((i) => ({
            productId: sizedId(i.productId, i.variant),
            name: i.name ?? 'Product',
            imageUrl: i.imageUrl,
            sellingPrice: i.sellingPrice ?? 0,
            quantity: i.quantity,
          }))
        : [],
    )
  }, [open, combo])

  // Default the active tab to the FIRST category (07C — start where the products
  // are), once per open and only after sections load. Never overrides a later
  // manual choice.
  useEffect(() => {
    if (!open) {
      didDefaultSection.current = false
      return
    }
    if (didDefaultSection.current || sections === undefined) return
    didDefaultSection.current = true
    setSectionId(sections.length > 0 ? sections[0].id : 'all')
  }, [open, sections])

  // Half and Full are dishes of their own here.
  const sized = useMemo(() => bySize(products ?? []), [products])
  const visibleProducts = useMemo(() => {
    const list = sized
    return sectionId === 'all' ? list : list.filter((p) => p.categoryId === sectionId)
  }, [sized, sectionId])

  const { visible: shownProducts, hasMore, sentinelRef } = useProgressiveReveal(visibleProducts, 12)

  const totalPrice = picked.reduce((sum, p) => sum + p.sellingPrice * p.quantity, 0)
  // One more item given with the dishes, which are paid for in full.
  const inside = new Set(picked.map((p) => splitSizedId(p.productId).productId))
  const gifts = sized
    .filter((p) => p.isVisible && p.inStock && p.sellingPrice > 0 && !inside.has(splitSizedId(p.id).productId))
    .sort((a, b) => a.sellingPrice - b.sellingPrice)
  const gift = way === 'free' ? gifts.find((g) => g.id === giftId) : undefined
  const typed = Number(amount) || 0
  const priceNum =
    way === 'price'
      ? typed
      : way === 'free'
        ? gift
          ? totalPrice
          : 0
        : typed > 0
          ? Math.max(0, Math.round(way === 'percent' ? totalPrice * (1 - typed / 100) : totalPrice - typed))
          : 0
  const savings = gift ? gift.sellingPrice : Math.max(0, totalPrice - priceNum)
  const pending = create.isPending || update.isPending
  // What the server will call it when the name is left blank.
  const autoName = [...picked, ...(gift ? [{ name: gift.name, quantity: 1 }] : [])]
    .map((p) => (p.quantity > 1 ? `${p.quantity}× ${p.name}` : p.name))
    .join(' + ')

  function setQuantity(productId: string, delta: number) {
    setPicked((prev) =>
      prev.map((p) =>
        p.productId === productId
          ? { ...p, quantity: Math.max(1, Math.min(9, p.quantity + delta)) }
          : p,
      ),
    )
  }

  function toggleProduct(product: SizedProduct) {
    setPicked((prev) => {
      const existing = prev.find((p) => p.productId === product.id)
      if (existing) return prev.filter((p) => p.productId !== product.id)
      if (prev.length >= MAX) {
        toast.info(`A combo can have up to ${MAX} products`)
        return prev
      }
      return [
        ...prev,
        {
          productId: product.id,
          name: product.name,
          imageUrl: product.imageUrl,
          sellingPrice: product.sellingPrice,
          quantity: 1,
        },
      ]
    })
  }

  async function handleSave() {
    if (picked.length < MIN) return setError(`Pick at least ${MIN} products.`)
    if (way === 'free' && picked.length >= MAX) return setError(`A combo can have ${MAX} items. Take one out to give another free.`)
    if (way === 'free' && !gift) return setError('Choose the free item.')
    if (way === 'percent' && typed >= 100) return setError('Type a number from 1 to 99.')
    if (priceNum <= 0) return setError(way === 'off' && typed > 0 ? 'That is more than the items cost.' : 'Set how much off.')

    const values: ComboFormValues = {
      // Blank → named after its items on the server.
      name: name.trim() || null,
      combo_price: priceNum,
      coins_earned: coins ? Number(coins) : null,
      wallet_coins_accepted: walletCoins,
      coins_accepted: walletCoins && coinsAccepted ? Number(coinsAccepted) : 0,
      next_visit_coupon: coupon.trim() || null,
      bonus_reward: bonus.trim() || null,
      is_visible: visible,
      // A fresh duration also restarts the combo from now.
      ...(duration !== 'keep' && { starts_at: null, ends_at: endFor(duration), auto_disable: true }),
      items: [...picked, ...(gift ? [{ productId: gift.id, quantity: 1 }] : [])].map((p) => {
        const { productId, variant } = splitSizedId(p.productId)
        return { product_id: productId, variant, quantity: p.quantity }
      }),
      image,
    }

    try {
      if (isEdit) {
        await update.mutateAsync({ id: combo.id, values })
        toast.success('Combo updated')
      } else {
        await create.mutateAsync(values)
        toast.success('Combo created')
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  const pickedIds = new Set(picked.map((p) => p.productId))

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-lg flex-col gap-0 p-0">
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{isEdit ? 'Edit combo' : 'Build a combo'}</SheetTitle>
          <SheetDescription>Tap {MIN}–{MAX} products, set a price and how long it runs.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          {/* Basket */}
          <div className="rounded-2xl border border-dashed border-border-strong bg-surface-muted p-3">
            <div className="mb-2 flex items-center gap-2 text-caption font-medium text-text-secondary">
              <ShoppingBasket className="size-4" aria-hidden />
              Combo basket ({picked.length}/{MAX})
            </div>
            {picked.length === 0 ? (
              <p className="py-3 text-center text-small text-text-muted">Tap products below to add them.</p>
            ) : (
              <div className="flex flex-wrap gap-2">
                <AnimatePresence mode="popLayout">
                  {picked.map((p) => (
                    <motion.div
                      key={p.productId}
                      layout={!reduce}
                      initial={reduce ? false : { scale: 0, opacity: 0 }}
                      animate={{ scale: 1, opacity: 1 }}
                      exit={reduce ? undefined : { scale: 0, opacity: 0 }}
                      transition={{ type: 'spring', stiffness: 500, damping: 30 }}
                      className="flex items-center gap-2 rounded-full bg-surface py-1 pl-1 pr-2 shadow-soft"
                    >
                      <span className="grid size-7 place-items-center overflow-hidden rounded-full bg-surface-muted">
                        {p.imageUrl ? (
                          <img src={p.imageUrl} alt="" className="size-full object-cover" />
                        ) : (
                          <Utensils className="size-3.5 text-text-muted" aria-hidden />
                        )}
                      </span>
                      <span className="max-w-24 truncate text-small font-medium text-foreground">{p.name}</span>
                      {/* Quantity — optional, defaults to 1. */}
                      <span className="flex items-center gap-1 rounded-full bg-surface-muted px-1 py-0.5">
                        <button
                          type="button"
                          aria-label={`Decrease ${p.name} quantity`}
                          onClick={() => setQuantity(p.productId, -1)}
                          disabled={p.quantity <= 1}
                          className="grid size-4 place-items-center rounded-full text-text-secondary hover:text-foreground disabled:opacity-40"
                        >
                          <Minus className="size-3" aria-hidden />
                        </button>
                        <span className="min-w-4 text-center text-small font-semibold tabular-nums text-foreground">
                          {p.quantity}
                        </span>
                        <button
                          type="button"
                          aria-label={`Increase ${p.name} quantity`}
                          onClick={() => setQuantity(p.productId, 1)}
                          disabled={p.quantity >= 9}
                          className="grid size-4 place-items-center rounded-full text-text-secondary hover:text-foreground disabled:opacity-40"
                        >
                          <Plus className="size-3" aria-hidden />
                        </button>
                      </span>
                      <button
                        type="button"
                        aria-label={`Remove ${p.name}`}
                        onClick={() => setPicked((prev) => prev.filter((x) => x.productId !== p.productId))}
                        className="text-text-muted hover:text-destructive"
                      >
                        <X className="size-3.5" aria-hidden />
                      </button>
                    </motion.div>
                  ))}
                </AnimatePresence>
              </div>
            )}
            {picked.length > 0 && (
              <div className="mt-3 flex items-center justify-between border-t border-border pt-2 text-caption">
                <span className="text-text-secondary">Items total ₹{totalPrice}</span>
                {priceNum > 0 && <span className="font-semibold text-success">Customer saves ₹{Math.round(savings * 100) / 100}</span>}
              </div>
            )}
          </div>

          {/* Section filter — categories first, All last (07C). Scrolls sideways
              so a long menu stays one tidy row instead of a tall wrapped block. */}
          {sections && sections.length > 0 && (
            <div className="-mx-5 flex gap-2 overflow-x-auto px-5 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {sections.map((s) => (
                <SectionChip
                  key={s.id}
                  label={s.name}
                  active={sectionId === s.id}
                  onClick={() => setSectionId(s.id)}
                />
              ))}
              <SectionChip label="All" active={sectionId === 'all'} onClick={() => setSectionId('all')} />
            </div>
          )}

          {/* Product grid */}
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
            {shownProducts.map((product) => {
              const active = pickedIds.has(product.id)
              return (
                <button
                  key={product.id}
                  type="button"
                  onClick={() => toggleProduct(product)}
                  className={cn(
                    'group relative overflow-hidden rounded-2xl border bg-surface text-left transition-colors',
                    active ? 'border-primary ring-2 ring-primary' : 'border-border hover:border-border-strong',
                  )}
                >
                  <div className="aspect-square w-full bg-surface-muted">
                    {product.imageUrl ? (
                      <img src={product.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                    ) : (
                      <div className="grid size-full place-items-center text-text-muted">
                        <Utensils className="size-6" aria-hidden />
                      </div>
                    )}
                  </div>
                  <div className="p-2">
                    <p className="truncate text-small font-medium text-foreground">{product.dishName}</p>
                    <SizeTag size={product.size} className="my-0.5" />
                    <p className="text-small text-text-muted">₹{product.sellingPrice}</p>
                  </div>
                  <span
                    className={cn(
                      'absolute right-2 top-2 grid size-6 place-items-center rounded-full shadow-soft transition-colors',
                      active ? 'bg-primary text-primary-foreground' : 'bg-surface/90 text-text-secondary',
                    )}
                  >
                    {active ? <Check className="size-3.5" aria-hidden /> : <Plus className="size-3.5" aria-hidden />}
                  </span>
                </button>
              )
            })}
          </div>
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-3">
              <Spinner size={20} label="Loading more products" />
            </div>
          )}
          {visibleProducts.length === 0 && (
            <p className="py-4 text-center text-small text-text-muted">
              No products here yet. Add products first.
            </p>
          )}

          {/* Combo details — only what every combo needs; the rest is under "More options". */}
          <div className="space-y-4 border-t border-border pt-5">
            <div className="space-y-1.5">
              <Label>What does the customer get?</Label>
              <SegmentedControl<PriceWay>
                ariaLabel="What does the customer get?"
                size="sm"
                className="grid w-full grid-cols-4"
                options={PRICE_WAYS}
                value={way}
                onChange={(next) => {
                  setWay(next)
                  setAmount('')
                  setError(null)
                }}
              />
              {way === 'free' ? (
                <GiftPicker
                  gifts={gifts.map((g) => ({
                    productId: g.id,
                    name: g.name,
                    dishName: g.dishName,
                    size: g.size,
                    category: g.categoryName,
                    imageUrl: g.imageUrl,
                    mrp: null,
                    price: g.sellingPrice,
                  }))}
                  value={giftId}
                  onPick={setGiftId}
                />
              ) : (
                <Input
                  id="combo-price"
                  inputMode="decimal"
                  aria-label={way === 'price' ? 'Combo price in rupees' : way === 'percent' ? 'Percent off' : 'Rupees off'}
                  value={amount}
                  onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))}
                  placeholder={way === 'price' ? 'Price, e.g. 199' : way === 'percent' ? '%, e.g. 10' : '₹, e.g. 20'}
                />
              )}
              {priceNum > 0 && picked.length >= MIN && (
                <p className="text-caption font-semibold text-foreground" aria-live="polite">
                  Customer pays ₹{priceNum}
                  {gift && ` and gets ${gift.name} free`}
                </p>
              )}
            </div>

            <div className="space-y-2">
              <Label className="flex items-center gap-1.5">
                <Timer className="size-4" aria-hidden /> How long should it show?
              </Label>
              <div className="flex flex-wrap gap-2">
                {DURATIONS.map((d) => (
                  <SectionChip
                    key={d.value}
                    label={d.label}
                    active={duration === d.value}
                    onClick={() => setDuration(d.value)}
                  />
                ))}
              </div>
              <p className="text-small text-text-muted">
                {durationHint(duration, combo?.endsAt ?? null)}
              </p>
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="combo-name">Combo name (optional)</Label>
              <Input
                id="combo-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={autoName || 'e.g. Burger + Fries + Coke'}
              />
              {!name.trim() && autoName && (
                <p className="text-small text-text-muted">Left blank, it’s called “{autoName}”.</p>
              )}
            </div>

            <label className="flex items-center justify-between gap-4 py-0.5">
              <span className="text-caption font-medium text-foreground">Visible to customers</span>
              <Switch checked={visible} onCheckedChange={setVisible} />
            </label>

            <button
              type="button"
              onClick={() => setShowMore((v) => !v)}
              aria-expanded={showMore}
              className="flex w-full items-center justify-between rounded-xl bg-surface-muted px-3 py-2.5 text-caption font-medium text-foreground"
            >
              More options
              <span className="inline-flex items-center gap-1 text-small text-text-muted">
                Photo, coins, rewards
                <ChevronDown className={cn('size-4 transition-transform', showMore && 'rotate-180')} aria-hidden />
              </span>
            </button>

            {showMore && (
              <div className="space-y-4">
                <ImageCropField
                  label="Combo image"
                  shape="rect"
                  aspect={4 / 3}
                  value={image}
                  previewUrl={combo?.imageUrl}
                  onChange={setImage}
                  hint="Leave empty to show the item photos."
                />

                <div className="space-y-1.5">
                  <Label htmlFor="combo-coins">Coins earned</Label>
                  <Input id="combo-coins" inputMode="numeric" value={coins} onChange={(e) => setCoins(e.target.value)} placeholder="e.g. 20" />
                </div>

                <div className="space-y-1.5">
                  <Label htmlFor="combo-coupon">Next-visit coupon</Label>
                  <Input id="combo-coupon" value={coupon} onChange={(e) => setCoupon(e.target.value)} placeholder="e.g. 10% off next visit" />
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="combo-bonus">Bonus reward</Label>
                  <Input id="combo-bonus" value={bonus} onChange={(e) => setBonus(e.target.value)} placeholder="e.g. Free dessert" />
                </div>

                <label className="flex items-center justify-between gap-4 py-0.5">
                  <span className="text-caption font-medium text-foreground">Accept wallet coins</span>
                  <Switch checked={walletCoins} onCheckedChange={setWalletCoins} />
                </label>
                {walletCoins && (
                  <div className="space-y-1.5">
                    <Label htmlFor="combo-coins-accepted">Accept up to (coins)</Label>
                    <Input
                      id="combo-coins-accepted"
                      inputMode="numeric"
                      value={coinsAccepted}
                      onChange={(e) => setCoinsAccepted(e.target.value)}
                      placeholder="e.g. 15"
                    />
                    <p className="text-small text-text-muted">
                      Most Listee coins a customer can spend on this combo (₹1 per coin).
                    </p>
                  </div>
                )}
              </div>
            )}

            {error && <p className="text-caption text-destructive">{error}</p>}
          </div>
        </div>

        <SheetFooter className="border-t border-border px-5 py-4">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={pending}>
            Cancel
          </Button>
          <Button onClick={() => void handleSave()} isLoading={pending} disabled={picked.length < MIN}>
            {isEdit ? 'Save combo' : 'Create combo'}
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

function SectionChip({ label, active, onClick }: { label: string; active: boolean; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className={cn(
        'shrink-0 whitespace-nowrap rounded-full px-3 py-1 text-small font-medium transition-colors',
        active ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-text-secondary hover:text-foreground',
      )}
    >
      {label}
    </button>
  )
}
