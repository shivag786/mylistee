import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Utensils, Star, Sparkles, Tag, Plus, Minus, Flame, Expand } from 'lucide-react'
import { Badge } from '@/components/ui/badge'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ExpandableText } from '@/components/data/ExpandableText'
import { cart, useCart, type CartItem } from '@/features/orders/cartStore'
import { fadeInUp } from '@/animations'
import { cn } from '@/utils/cn'
import type { PublicCombo, PublicMenuSection, PublicProduct } from '../publicTypes'
import { requestTiltPermission } from '../hooks/useTilt'
import { DishPhoto } from './dish/DishPhoto'
import { DishViewer } from './dish/DishViewer'
import { comboDish, dishKey, productDish, viewableDishes, type Dish } from './dish/dish'
import { ComboSheet } from './dish/ComboSheet'
import { ComboTimer } from '@/features/combos/components/ComboTimer'
import { MenuJump } from './MenuJump'
import { ProductOptionsSheet } from './ProductOptionsSheet'
import { useAppConfig } from '@/hooks/useAppConfig'

/** `quiet` skips the "added" toast — the dish viewer shows its own cart button instead. */
type AddHandler = (item: Omit<CartItem, 'quantity'>, opts?: { quiet?: boolean; quantity?: number }) => void
type OpenHandler = (key: string) => void
/** +1 / −1 on a menu item's stepper. */
type StepHandler = (type: CartItem['type'], id: string, delta: 1 | -1) => void

/** Sizes or add-ons mean the customer picks before adding. */
const isCustomisable = (p?: PublicProduct) =>
  Boolean(p && ((p.variants?.length ?? 0) > 0 || (p.addons?.length ?? 0) > 0))

/**
 * Whether menu cards are tinted with each dish's colours — the admin's "dish
 * colours on shop menu cards" switch. The full-screen viewer ignores it.
 */
const TintContext = createContext(true)

const FOOD_DOT: Record<string, string> = {
  veg: 'border-success text-success',
  non_veg: 'border-destructive text-destructive',
  egg: 'border-warning text-warning',
}

/** "Must try" needs a few photos to look like a shelf rather than a gap. */
const MUST_TRY_MIN = 2
const MUST_TRY_MAX = 10

interface MenuListProps {
  menu: PublicMenuSection[]
  combos: PublicCombo[]
  businessSlug: string
  onAdd?: AddHandler
  /** Product to scroll to and highlight (deep-link from a home deal). */
  focusProductId?: string
  /** The shop takes custom cakes: the Menu button lists them too. */
  customCakes?: boolean
}

/**
 * Customer-facing menu (Phase 7.4/7.5): a "Must try" shelf, then combos and
 * products by section as plain rows. A dish with a photo shows it small; tapping
 * it opens the full-screen 3D dish viewer. The floating Menu button jumps to a section.
 */
export function MenuList({ menu, combos, businessSlug, onAdd, focusProductId, customCakes }: MenuListProps) {
  const cartData = useCart()
  const inShop = cartData?.businessSlug === businessSlug
  const { data: config } = useAppConfig()
  const tint = config?.theme?.menuCardColors ?? true

  // All lines of an item count — a Small and a Large pizza are both "pizza".
  const qtyOf = (type: CartItem['type'], id: string) =>
    inShop
      ? (cartData?.items.filter((i) => i.type === type && i.id === id).reduce((n, i) => n + i.quantity, 0) ?? 0)
      : 0

  const productsById = useMemo(
    () => new Map(menu.flatMap((s) => s.products).map((p) => [p.id, p])),
    [menu],
  )
  const [customising, setCustomising] = useState<PublicProduct | null>(null)

  // A product with sizes / add-ons opens the picker instead of going straight in.
  const add: AddHandler | undefined =
    onAdd &&
    ((item, opts) => {
      const product = item.type === 'product' && !item.options ? productsById.get(item.id) : undefined
      if (product && isCustomisable(product)) setCustomising(product)
      else onAdd(item, opts)
    })

  const step: StepHandler = (type, id, delta) => {
    const product = type === 'product' ? productsById.get(id) : undefined
    if (product && isCustomisable(product)) {
      // "+" picks again (maybe another size); "−" takes one off the newest pick.
      if (delta > 0) setCustomising(product)
      else cart.decrementLatest(type, id)
    } else {
      cart.setQuantity(type, id, qtyOf(type, id) + delta)
    }
  }

  const activeCombos = combos.filter((c) => c.isActiveNow)
  // Combos open their own sheet (every item listed), so the photo viewer is products only.
  const dishes = useMemo(() => viewableDishes(menu), [menu])
  const [openComboId, setOpenComboId] = useState<string | null>(null)
  const openCombo = activeCombos.find((c) => c.id === openComboId) ?? null
  const mustTry = useMemo(() => {
    const picks = menu
      .flatMap((s) => s.products.map((p) => ({ p, s })))
      .filter(({ p }) => p.imageUrl && p.inStock && (p.isBestseller || p.isTodaysSpecial || p.isPopular || p.isRecommended))
      .slice(0, MUST_TRY_MAX)
      .map(({ p, s }) => productDish(p, s.name))
    return picks.length >= MUST_TRY_MIN ? picks : []
  }, [menu])

  const [viewerAt, setViewerAt] = useState<number | null>(null)
  const openDish: OpenHandler = (key) => {
    const at = dishes.findIndex((d) => d.key === key)
    if (at < 0) return
    // Asked inside the tap: iOS only shows the motion prompt from a gesture.
    void requestTiltPermission().finally(() => setViewerAt(at))
  }

  if (menu.length === 0 && activeCombos.length === 0) {
    return (
      <EmptyState
        icon={<Utensils className="size-7" />}
        title="Menu coming soon"
        description="This shop hasn't added its menu yet. Check back shortly."
      />
    )
  }

  return (
    <TintContext.Provider value={tint}>
    <div className="space-y-6">
      {mustTry.length > 0 && (
        <section className="space-y-2">
          <SectionTitle icon={<Flame className="size-4 text-warning" aria-hidden />}>Must try</SectionTitle>
          <div className="-mx-4 flex snap-x snap-mandatory scroll-px-4 gap-3 overflow-x-auto px-4 pb-4 [scrollbar-width:none]">
            {mustTry.map((dish, i) => (
              <MustTryCard
                key={dish.key}
                dish={dish}
                index={i}
                qty={qtyOf(dish.type, dish.id)}
                onOpen={openDish}
                onAdd={add}
                onStep={step}
              />
            ))}
          </div>
        </section>
      )}

      {activeCombos.length > 0 && (
        <section id="menu-combos" className="scroll-mt-20 space-y-3">
          <SectionTitle>Save with combos</SectionTitle>
          {/* Phones swipe sideways; from a tablet up they sit two in a row. */}
          <div
            className={cn(
              'gap-3 sm:grid sm:grid-cols-2',
              activeCombos.length > 1 &&
                '-mx-4 flex snap-x scroll-px-4 overflow-x-auto px-4 [scrollbar-width:none] sm:mx-0 sm:overflow-visible sm:px-0',
            )}
          >
            {activeCombos.map((combo, i) => (
              <RevealCard
                key={combo.id}
                delay={Math.min(i, 3) * 0.08}
                className={cn(activeCombos.length > 1 && 'w-[78%] max-w-72 shrink-0 snap-start sm:w-auto sm:max-w-none')}
              >
                <ComboItem combo={combo} qty={qtyOf('combo', combo.id)} onAdd={onAdd} onOpen={() => setOpenComboId(combo.id)} />
              </RevealCard>
            ))}
          </div>
        </section>
      )}

      {menu.map((section) => (
        <section key={section.id} id={`menu-${section.id}`} className="scroll-mt-20 space-y-3">
          <SectionTitle>
            {section.name}
            <span className="text-caption font-semibold text-text-secondary">
              · {section.products.length} {section.products.length === 1 ? 'item' : 'items'}
            </span>
          </SectionTitle>
          <div className="divide-y divide-border overflow-hidden rounded-2xl border border-border bg-surface">
            {section.products.map((product) => (
              <ProductRow
                key={product.id}
                product={product}
                qty={qtyOf('product', product.id)}
                onAdd={add}
                onStep={step}
                onOpen={openDish}
                focus={product.id === focusProductId}
              />
            ))}
          </div>
        </section>
      ))}

      <MenuJump
        cakeSlug={customCakes ? businessSlug : undefined}
        entries={[
          ...(activeCombos.length > 0 ? [{ id: 'menu-combos', label: 'Combo', count: activeCombos.length }] : []),
          ...menu.map((s) => ({ id: `menu-${s.id}`, label: s.name, count: s.products.length })),
        ]}
      />

      <ComboSheet
        combo={openCombo}
        onOpenChange={(o) => !o && setOpenComboId(null)}
        action={
          openCombo &&
          onAdd && (
            <AddControl
              qty={qtyOf('combo', openCombo.id)}
              onAdd={() => onAdd(comboDish(openCombo).cartItem)}
              onInc={() => cart.setQuantity('combo', openCombo.id, qtyOf('combo', openCombo.id) + 1)}
              onDec={() => cart.setQuantity('combo', openCombo.id, qtyOf('combo', openCombo.id) - 1)}
            />
          )
        }
      />

      <DishViewer
        dishes={dishes}
        openAt={viewerAt}
        onClose={() => setViewerAt(null)}
        qtyOf={(d: Dish) => qtyOf(d.type, d.id)}
        onAdd={add ? (d: Dish) => add(d.cartItem, { quiet: true }) : undefined}
        onStep={(d: Dish, delta) => step(d.type, d.id, delta)}
      />

      <ProductOptionsSheet
        product={customising}
        onClose={() => setCustomising(null)}
        onConfirm={(item, quantity) => {
          setCustomising(null)
          onAdd?.(item, { quantity })
        }}
      />
    </div>
    </TintContext.Provider>
  )
}

function SectionTitle({ icon, children }: { icon?: ReactNode; children: ReactNode }) {
  return (
    <h3 className="flex flex-wrap items-baseline gap-1.5 text-body-lg font-extrabold text-foreground">
      {icon}
      {children}
    </h3>
  )
}

/** Fades a card up the first time it scrolls into view. */
function RevealCard({ children, delay = 0, className }: { children: ReactNode; delay?: number; className?: string }) {
  const reduce = useReducedMotion()
  if (reduce) return <div className={className}>{children}</div>
  return (
    <motion.div
      className={className}
      variants={fadeInUp}
      initial="hidden"
      whileInView="visible"
      viewport={{ once: true, margin: '-30px' }}
      transition={{ delay }}
    >
      {children}
    </motion.div>
  )
}

/**
 * "Most ordered" social-proof badge. Shows the real order count whenever the item
 * has been ordered; a hot flame + warning tone once it clears the popularity
 * threshold, otherwise a quiet neutral count.
 */
function PopularBadge({ count, popular }: { count?: number | null; popular?: boolean }) {
  const n = count ?? 0
  return (
    <Badge tone={popular ? 'warning' : 'neutral'} size="sm" className="gap-0.5">
      <Flame className={cn('size-2.5', popular && 'fill-current')} aria-hidden />
      {n > 0 ? `${n} ordered` : 'Popular'}
    </Badge>
  )
}

/**
 * Add button, morphing into a −/qty/+ stepper once the item is in the cart.
 * `floating` sits it over the bottom edge of a photo.
 */
function AddControl({
  qty,
  disabled,
  floating,
  onAdd,
  onInc,
  onDec,
}: {
  qty: number
  disabled?: boolean
  floating?: boolean
  onAdd: () => void
  onInc: () => void
  onDec: () => void
}) {
  const reduce = useReducedMotion()
  const shell = cn(
    'inline-flex h-9 min-w-[5.5rem] items-center justify-center rounded-full text-caption font-bold',
    floating ? 'bg-surface text-primary shadow-floating ring-1 ring-border' : 'border border-primary text-primary',
  )

  if (disabled) {
    return (
      <span className={cn(shell, 'min-w-0 px-3 font-medium text-destructive', !floating && 'border-transparent')}>
        Out of stock
      </span>
    )
  }

  return (
    <AnimatePresence mode="popLayout" initial={false}>
      {qty <= 0 ? (
        <motion.button
          key="add"
          type="button"
          onClick={onAdd}
          whileTap={{ scale: 0.92 }}
          initial={reduce ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className={cn(shell, 'gap-1 px-4 hover:bg-primary-soft')}
        >
          <Plus className="size-3.5" aria-hidden /> ADD
        </motion.button>
      ) : (
        <motion.div
          key="stepper"
          initial={reduce ? false : { opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          exit={{ opacity: 0, scale: 0.8 }}
          className={cn(shell, 'justify-between gap-1 px-1')}
        >
          <button type="button" aria-label="Decrease" onClick={onDec} className="grid size-7 place-items-center rounded-full hover:bg-primary-soft">
            <Minus className="size-3.5" aria-hidden />
          </button>
          <motion.span
            key={qty}
            initial={reduce ? false : { y: -6, opacity: 0 }}
            animate={{ y: 0, opacity: 1 }}
            className="w-4 text-center text-foreground"
          >
            {qty}
          </motion.span>
          <button type="button" aria-label="Increase" onClick={onInc} className="grid size-7 place-items-center rounded-full hover:bg-primary-soft">
            <Plus className="size-3.5" aria-hidden />
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  )
}

/** Photo button that opens the 3D viewer. */
function PhotoButton({ src, label, onOpen }: { src: string; label: string; onOpen: () => void }) {
  const tint = useContext(TintContext)
  return (
    <motion.button
      type="button"
      onClick={onOpen}
      whileTap={{ scale: 0.95 }}
      className="group relative block w-full rounded-2xl focus:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      aria-label={`View ${label}`}
    >
      <DishPhoto
        src={src}
        glow={tint ? 'soft' : 'none'}
        className="transition-transform duration-300 group-hover:-translate-y-0.5"
      />
      <span className="absolute right-1.5 top-1.5 grid size-6 place-items-center rounded-full bg-black/35 text-white backdrop-blur-sm" aria-hidden>
        <Expand className="size-3" />
      </span>
    </motion.button>
  )
}

function MustTryCard({
  dish,
  index,
  qty,
  onOpen,
  onAdd,
  onStep,
}: {
  dish: Dish
  index: number
  qty: number
  onOpen: OpenHandler
  onAdd?: AddHandler
  onStep: StepHandler
}) {
  return (
    <RevealCard delay={Math.min(index, 4) * 0.06} className="w-40 shrink-0 snap-start">
      <div className="space-y-2">
        <PhotoButton src={dish.imageUrl!} label={dish.name} onOpen={() => onOpen(dish.key)} />
        <div className="space-y-0.5 px-0.5">
          <p className="line-clamp-1 text-caption font-semibold text-foreground">{dish.name}</p>
          <div className="flex items-center justify-between gap-1">
            <span className="text-caption font-bold text-foreground">₹{dish.price}</span>
            {onAdd && (
              <AddControl
                qty={qty}
                onAdd={() => onAdd(dish.cartItem)}
                onInc={() => onStep(dish.type, dish.id, 1)}
                onDec={() => onStep(dish.type, dish.id, -1)}
              />
            )}
          </div>
        </div>
      </div>
    </RevealCard>
  )
}

/** One dish: name, sizes and price on a line, its photo (if any) at the end. */
function ProductRow({
  product,
  qty,
  onAdd,
  onStep,
  onOpen,
  focus,
}: {
  product: PublicProduct
  qty: number
  onAdd?: AddHandler
  onStep: StepHandler
  onOpen: OpenHandler
  focus?: boolean
}) {
  const customisable = isCustomisable(product)
  const dish = productDish(product, '')
  const hasOffer = Boolean(product.activeOffer) && product.effectivePrice != null

  const ref = useRef<HTMLDivElement>(null)
  const [highlight, setHighlight] = useState(false)

  // Deep-linked from a home deal: scroll into view and pulse a ring briefly.
  useEffect(() => {
    if (!focus) return
    const el = ref.current
    const t = setTimeout(() => {
      el?.scrollIntoView({ behavior: 'smooth', block: 'center' })
      setHighlight(true)
    }, 250)
    const clear = setTimeout(() => setHighlight(false), 2600)
    return () => {
      clearTimeout(t)
      clearTimeout(clear)
    }
  }, [focus])

  const add = onAdd ? () => onAdd(dish.cartItem) : undefined
  const sizes = product.variants ?? []
  const control = add && (
    <AddControl
      qty={qty}
      disabled={!product.inStock}
      floating={Boolean(product.imageUrl)}
      onAdd={add}
      onInc={() => onStep('product', product.id, 1)}
      onDec={() => onStep('product', product.id, -1)}
    />
  )
  // A hint under the button that a picker opens.
  const controlBlock = control && (
    <div className="flex flex-col items-center gap-0.5">
      {control}
      {customisable && product.inStock && (
        <span className="text-[10px] font-medium text-text-muted">Customisable</span>
      )}
    </div>
  )

  return (
    <div
      ref={ref}
      id={`product-${product.id}`}
      className={cn(
        'flex scroll-mt-24 items-center gap-3 p-3.5 transition-shadow duration-300',
        highlight && 'ring-2 ring-inset ring-primary',
        !product.inStock && 'opacity-70',
      )}
    >

      <div className="min-w-0 flex-1">
        {/* items-start + the dot's nudge keep the veg/non-veg marker on the
            first line now that long names wrap instead of truncating. */}
        <div className="flex items-start gap-1.5">
          {product.foodType && (
            <span className={`mt-1 grid size-3 shrink-0 place-items-center rounded-[3px] border-2 ${FOOD_DOT[product.foodType] ?? ''}`} aria-label={product.foodType}>
              <span className="size-1 rounded-full bg-current" />
            </span>
          )}
          <p className="text-body font-semibold break-words text-foreground">{product.name}</p>
        </div>

        <div className="mt-1 flex items-baseline gap-1.5">
          <span className={`text-body font-bold ${hasOffer ? 'text-success' : 'text-foreground'}`}>₹{dish.price}</span>
          {sizes.length > 0 && <span className="text-small text-text-secondary">onwards</span>}
          {dish.strikePrice != null && <span className="text-small text-text-muted line-through">₹{dish.strikePrice}</span>}
          {product.discountPercent > 0 && !hasOffer && (
            <Badge size="sm" className="offer-tag bg-offer-soft text-offer">{product.discountPercent}% off</Badge>
          )}
        </div>

        {sizes.length > 0 && (
          <p className="mt-0.5 text-small text-text-secondary">
            {sizes.map((v, i) => {
              const now = v.effectivePrice ?? v.sellingPrice
              return (
                <span key={v.id}>
                  {i > 0 && ' · '}
                  {v.label ?? v.name}{' '}
                  {now < v.sellingPrice ? (
                    <>
                      <span className="font-semibold text-success">₹{now}</span> <s className="text-text-muted">₹{v.sellingPrice}</s>
                    </>
                  ) : (
                    `₹${now}`
                  )}
                </span>
              )
            })}
          </p>
        )}

        {(((product.orderCount ?? 0) > 0 || product.isPopular) ||
          product.isBestseller ||
          product.isTodaysSpecial ||
          product.promo) && (
          <div className="mt-1.5 flex flex-wrap items-center gap-1">
            {((product.orderCount ?? 0) > 0 || product.isPopular) && (
              <PopularBadge count={product.orderCount} popular={product.isPopular} />
            )}
            {product.isBestseller && (
              <Badge tone="premium" size="sm" className="gap-0.5">
                <Star className="size-2.5" aria-hidden /> Bestseller
              </Badge>
            )}
            {product.isTodaysSpecial && (
              <Badge tone="warning" size="sm" className="gap-0.5">
                <Sparkles className="size-2.5" aria-hidden /> Special
              </Badge>
            )}
            {product.promo && (
              <Badge tone="primary" size="sm" className="gap-0.5">
                <Tag className="size-2.5" aria-hidden /> {product.promo.label}
              </Badge>
            )}
          </div>
        )}

        {product.inStock && product.stockQty != null && product.stockQty > 0 && product.stockQty <= 5 && (
          <p className="mt-1 text-small font-semibold text-warning">Only {product.stockQty} left</p>
        )}

        {product.description && <ExpandableText text={product.description} limit={90} className="mt-1.5 text-small" />}
      </div>

      {product.imageUrl ? (
        <div className="relative flex w-24 shrink-0 flex-col items-center">
          <PhotoButton src={product.imageUrl} label={product.name} onOpen={() => onOpen(dishKey('product', product.id))} />
          {controlBlock && <div className="relative z-10 -mt-4">{controlBlock}</div>}
        </div>
      ) : (
        controlBlock && <div className="relative shrink-0 self-center">{controlBlock}</div>
      )}
    </div>
  )
}

/** A combo in words: the saving, what is in it, the price. A photo only when there is one. */
function ComboItem({
  combo,
  qty,
  onAdd,
  onOpen,
}: {
  combo: PublicCombo
  qty: number
  onAdd?: AddHandler
  onOpen: () => void
}) {
  const dish = comboDish(combo)
  const photo = combo.imageUrl ?? combo.items.find((i) => i.imageUrl)?.imageUrl
  const contents = combo.items.map((i) => (i.quantity > 1 ? `${i.quantity} ` : '') + (i.name ?? 'Item')).join(' + ')

  return (
    <div className="flex h-full flex-col gap-2 rounded-2xl border border-border bg-surface p-3.5">
      <div className="flex min-h-6 flex-wrap items-center justify-between gap-1.5">
        {combo.savings > 0 && (
          <span className="rounded-full bg-success-soft px-2.5 py-0.5 text-small font-extrabold text-success">Save ₹{combo.savings}</span>
        )}
        <ComboTimer endsAt={combo.endsAt} className="px-2 py-0.5 shadow-none" />
      </div>
      <button type="button" onClick={onOpen} className="flex items-start gap-3 rounded-xl text-left outline-none focus-visible:ring-2 focus-visible:ring-primary">
        <span className="min-w-0 flex-1">
          <span className="block text-body-lg font-extrabold leading-snug text-foreground">{combo.name}</span>
          <span className="mt-0.5 block text-caption text-text-secondary">{contents}</span>
        </span>
        {photo && <img src={photo} alt="" loading="lazy" className="size-16 shrink-0 rounded-xl object-cover" />}
      </button>
      <div className="mt-auto flex items-center justify-between gap-2 pt-1">
        <span className="flex items-baseline gap-1.5">
          <span className="text-title font-extrabold text-foreground">₹{combo.comboPrice}</span>
          {combo.totalPrice > combo.comboPrice && <span className="text-small text-text-muted line-through">₹{combo.totalPrice}</span>}
        </span>
        {onAdd && (
          <AddControl
            qty={qty}
            onAdd={() => onAdd(dish.cartItem)}
            onInc={() => cart.setQuantity('combo', combo.id, qty + 1)}
            onDec={() => cart.setQuantity('combo', combo.id, qty - 1)}
          />
        )}
      </div>
    </div>
  )
}
