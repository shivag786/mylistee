import { Link, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Check, Copy } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { rememberPostLoginTarget } from '@/features/auth/postLoginTarget'
import { ComboTimer } from '@/features/combos/components/ComboTimer'
import { cartCoupon, useCart, type CartItem } from '@/features/orders/cartStore'
import type { ShopPerks } from '@/features/rewards/types'
import { useShopOffer, type ShopOffer } from '@/features/rewards/useShopOffer'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import type { PublicMenuSection, PublicProduct } from '../publicTypes'
import { sharedEnd, shopDeals, type ShopDeal } from '../shopDeals'
import { productDish } from './dish/dish'

const TAG_COLOURS = ['text-green-300', 'text-blue-300', 'text-amber-200']
const FOCUS = 'outline-none focus-visible:ring-2 focus-visible:ring-white'
const ACTION = cn('flex min-h-11 w-full items-center justify-center gap-1.5 rounded-xl px-3 text-caption font-extrabold', FOCUS)
const MAIN = cn(ACTION, 'bg-amber-300 text-stone-900 transition-transform active:scale-[0.98]')
const QUIET = cn(ACTION, 'border border-stone-500 text-white')

interface TodayDealsProps {
  slug: string
  menu: PublicMenuSection[]
  perks?: ShopPerks
  isAuthenticated: boolean
  /** Adds a dish to the cart; absent while the shop takes no online orders. */
  onAdd?: (item: Omit<CartItem, 'quantity'>) => void
  /** Take the customer to the menu, or to one dish on it. */
  onShowMenu: (productId?: string) => void
}

/** "Today’s offers": every running offer in one dark box, each with the button that uses it. */
export function TodayDeals({ slug, menu, perks, isAuthenticated, onAdd, onShowMenu }: TodayDealsProps) {
  const reduce = useReducedMotion()
  const location = useLocation()
  const offer = useShopOffer(slug)
  const deals = shopDeals(menu, perks)
  if (deals.length === 0) return null
  const end = sharedEnd(deals)

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3 rounded-card bg-stone-900 p-4 text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-body-lg font-extrabold">Today’s offers</h2>
        {end ? (
          <ComboTimer endsAt={end} />
        ) : (
          !isAuthenticated && (
            <Link
              to={ROUTES.login}
              onClick={() => rememberPostLoginTarget(location.pathname + location.search)}
              className="text-caption font-bold text-amber-200 underline underline-offset-4"
            >
              Sign in
            </Link>
          )
        )}
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {deals.map((deal, i) => (
          <li key={deal.key} className={cn('flex shrink-0 snap-start sm:flex-1 sm:basis-52', deals.length === 1 ? 'w-full' : 'w-52')}>
            <DealTile
              deal={deal}
              slug={slug}
              offer={offer}
              tagClass={TAG_COLOURS[i % TAG_COLOURS.length]}
              showTimer={!end}
              onAdd={onAdd}
              onShowMenu={onShowMenu}
            />
          </li>
        ))}
      </ul>
    </motion.section>
  )
}

type TileProps = Pick<TodayDealsProps, 'slug' | 'onAdd' | 'onShowMenu'> & { deal: ShopDeal; offer: ShopOffer | null }

function DealTile({ tagClass, showTimer, ...props }: TileProps & { tagClass: string; showTimer: boolean }) {
  const { deal, offer, onAdd } = props
  const working =
    Boolean(onAdd) && offer !== null && offer.saved > 0 && (deal.kind === 'coupon' ? offer.code === deal.code : deal.kind === 'bill' && !offer.code)

  return (
    <div
      className={cn(
        'flex w-full flex-col items-start gap-1 rounded-xl border p-3 text-left transition-colors',
        working ? 'border-green-400 bg-green-950' : 'border-stone-700 bg-stone-800',
      )}
    >
      <span className={cn('text-small font-bold', tagClass)}>{deal.tag}</span>
      <span className="text-body font-extrabold leading-snug">{deal.title}</span>
      <span className="text-small text-stone-300">{deal.note}</span>
      {showTimer && <ComboTimer endsAt={deal.endsAt} className="mt-1" />}
      <div className="mt-auto w-full pt-2" aria-live="polite">
        <DealAction {...props} />
      </div>
    </div>
  )
}

/** What tapping does: use the coupon, add the dish, or go to the menu to reach the bill. */
function DealAction({ deal, slug, offer, onAdd, onShowMenu }: TileProps) {
  if (deal.kind === 'next') return null
  if (deal.kind === 'items') return <ItemsAction products={deal.products ?? []} slug={slug} onAdd={onAdd} onShowMenu={onShowMenu} />

  // No online orders right now: a code can only be kept for later.
  if (!onAdd) return deal.code ? <CopyCode code={deal.code} /> : null

  const chosen = (offer?.code ?? null) === (deal.code ?? null)
  if (!offer || !chosen) {
    return (
      <button type="button" onClick={() => cartCoupon.set(deal.code ? { slug, code: deal.code } : null)} className={!deal.code && offer?.saved ? QUIET : MAIN}>
        Use it
      </button>
    )
  }

  return (
    <div className="flex flex-wrap items-center justify-between gap-x-3">
      {offer.error ? (
        <p className="text-small font-semibold text-red-300">{offer.error}</p>
      ) : offer.left > 0 ? (
        <button type="button" onClick={() => onShowMenu()} className={MAIN}>
          ₹{offer.left} more to go
        </button>
      ) : offer.saved > 0 ? (
        <p className="flex min-h-11 items-center gap-1.5 text-caption font-extrabold text-green-300">
          <Check className="size-4 shrink-0" aria-hidden /> Applied, you save ₹{offer.saved}
        </p>
      ) : (
        <button type="button" onClick={() => onShowMenu()} className={MAIN}>
          Pick from the menu
        </button>
      )}
      {deal.code && (
        <button type="button" onClick={() => cartCoupon.set(null)} className={cn('min-h-11 rounded-xl px-1 text-small font-bold text-stone-300 underline underline-offset-4', FOCUS)}>
          Remove
        </button>
      )}
    </div>
  )
}

/** One plain dish goes straight in the cart; several, or one with sizes, are picked on the menu. */
function ItemsAction({ products, slug, onAdd, onShowMenu }: { products: PublicProduct[] } & Pick<TodayDealsProps, 'slug' | 'onAdd' | 'onShowMenu'>) {
  const current = useCart()
  const [first] = products
  if (!first) return null
  const plain = products.length === 1 && !first.variants?.length && !first.addons?.length
  if (!onAdd || !plain) {
    return (
      <button type="button" onClick={() => onShowMenu(first.id)} className={onAdd ? MAIN : QUIET}>
        {products.length > 1 ? 'See items' : 'See item'}
      </button>
    )
  }
  const inCart = current?.businessSlug === slug && current.items.some((i) => i.type === 'product' && i.id === first.id)
  return inCart ? (
    <button type="button" onClick={() => onShowMenu(first.id)} className={cn(QUIET, 'border-green-400 text-green-300')}>
      <Check className="size-4" aria-hidden /> In your cart
    </button>
  ) : (
    <button type="button" onClick={() => onAdd(productDish(first, '').cartItem)} className={MAIN}>
      Add to cart
    </button>
  )
}

function CopyCode({ code }: { code: string }) {
  function copy() {
    void navigator.clipboard?.writeText(code).catch(() => undefined)
    toast.success(`${code} copied`, 'Use it in the cart when ordering opens.')
  }
  return (
    <button type="button" onClick={copy} className={cn(QUIET, 'border-dashed font-mono tracking-wider')}>
      {code} <Copy className="size-3.5" aria-label="Copy" />
    </button>
  )
}
