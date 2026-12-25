import { useState } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { ChevronDown, Tag } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { TodayDeals } from '@/features/businesses/components/TodayDeals'
import type { ShopOffer } from '@/features/rewards/useShopOffer'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { cart, cartCoupon } from './cartStore'
import { useCartOffers } from './useCartOffers'

/**
 * The shop's offers, told only once something is in the cart: how much more
 * makes the bill cheaper, and every running offer one tap away.
 */
export function CartOffers({ slug, className }: { slug: string; className?: string }) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated } = useAuth()
  const [open, setOpen] = useState(false)
  const told = useCartOffers(slug)
  if (!told) return null
  const { shop, subtotal, menu, perks, count, goal, suggestion } = told

  /** The menu, at one dish when the offer is on it. The shop's page does the scrolling. */
  function showMenu(productId?: string) {
    setOpen(false)
    const path = ROUTES.businessProfile(slug)
    const here = location.pathname === path
    const search = new URLSearchParams(here ? location.search : '')
    if (productId) search.set('item', productId)
    else search.delete('item')
    navigate({ pathname: path, search: search.toString() }, { replace: here, state: { offerTapped: Date.now() } })
  }

  return (
    <div className={cn('space-y-2', className)}>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={reduce ? false : { height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={reduce ? undefined : { height: 0, opacity: 0 }}
            className="overflow-hidden"
          >
            <TodayDeals
              slug={slug}
              menu={menu}
              perks={perks}
              isAuthenticated={isAuthenticated}
              onAdd={(item) => {
                if (cart.add({ slug, name: shop }, item) === 'ok') toast.success(`${item.name} added`)
              }}
              onShowMenu={showMenu}
            />
          </motion.div>
        )}
      </AnimatePresence>
      <div className="flex items-center gap-3">
        <div className="min-w-0 flex-1">
          {goal ? (
            <CartGoal subtotal={subtotal} offer={goal} />
          ) : suggestion ? (
            <p className="text-small font-bold text-foreground">
              {suggestion.left > 0 ? `Add ₹${suggestion.left} more for ${suggestion.label}` : `You can use ${suggestion.label}`}
            </p>
          ) : (
            <p className="text-small font-bold text-foreground">Offers at this shop</p>
          )}
        </div>
        {suggestion?.left === 0 && (
          <button
            type="button"
            onClick={() => cartCoupon.set({ slug, code: suggestion.code })}
            className="min-h-9 shrink-0 rounded-button bg-primary px-3.5 text-small font-extrabold text-primary-foreground"
          >
            Apply
          </button>
        )}
        {count > 0 && (
          <button
            type="button"
            onClick={() => setOpen((o) => !o)}
            aria-expanded={open}
            className="inline-flex min-h-9 shrink-0 items-center gap-1 text-small font-bold text-primary"
          >
            <Tag className="size-3.5" aria-hidden />
            {count} {count === 1 ? 'offer' : 'offers'}
            <ChevronDown className={cn('size-3.5 transition-transform', !open && 'rotate-180')} aria-hidden />
          </button>
        )}
      </div>
    </div>
  )
}

/** "Add ₹100 more for 10% off" with a bar: how far the cart is from its offer (the coupon picked, else the bill discount). */
function CartGoal({ subtotal, offer }: { subtotal: number; offer: ShopOffer }) {
  const reduce = useReducedMotion()
  const { label, left, minBill, error } = offer
  const got = left === 0 && subtotal > 0 && !error
  return (
    <div className="space-y-1.5">
      <p className={cn('text-small font-bold', got ? 'text-success' : error ? 'text-destructive' : 'text-foreground')}>
        {error ?? (got ? `${label} applied!` : left > 0 ? `Add ₹${left} more for ${label}` : `${label} chosen`)}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          className={cn('h-full rounded-full', got ? 'bg-success' : 'bg-warning')}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${minBill > 0 ? Math.min(100, (subtotal / minBill) * 100) : got ? 100 : 0}%` }}
        />
      </div>
    </div>
  )
}
