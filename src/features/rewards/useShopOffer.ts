import { useLoadedBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { cartSubtotal, useCart, useCartCoupon } from '@/features/orders/cartStore'
import { orderLines } from '@/features/orders/orderLines'
import type { ShopPerks } from './types'
import { useCartQuote } from './useRewards'

/** The one offer working on this shop's cart: the coupon the customer picked, else the shop's bill discount. */
export interface ShopOffer {
  /** Null for the bill discount, which needs no code. */
  code: string | null
  label: string
  minBill: number
  /** ₹ still to add before it works. */
  left: number
  /** ₹ it takes off now, as the server priced it. */
  saved: number
  /** Why the server refused the coupon, once the bill is big enough. */
  error: string | null
}

/**
 * A coupon worth telling about while none is picked: the biggest one this bill
 * already reaches, else the one that needs the least more.
 */
export function suggestCoupon(perks: ShopPerks | undefined, subtotal: number): { code: string; label: string; left: number } | null {
  if (!perks || perks.billDiscount) return null
  const coupons = perks.coupons.map((c) => ({ code: c.code, label: c.label, minBill: c.minBill ?? 0, left: Math.max(0, Math.ceil((c.minBill ?? 0) - subtotal)) }))
  const reached = coupons.filter((c) => c.left === 0).sort((a, b) => b.minBill - a.minBill)
  const best = reached[0] ?? coupons.sort((a, b) => a.left - b.left)[0]
  return best ? { code: best.code, label: best.label, left: best.left } : null
}

/** The item total once the offer is off, to the paisa. */
export function afterOffer(subtotal: number, saved: number): number {
  return Math.max(0, Math.round((subtotal - saved) * 100) / 100)
}

/** Whether the offer has something to say next to the cart. */
export function hasCartGoal(offer: ShopOffer | null): offer is ShopOffer {
  return offer !== null && (offer.minBill > 0 || offer.code !== null)
}

export function useShopOffer(slug: string): ShopOffer | null {
  const current = useCart()
  const code = useCartCoupon(slug)
  const perks = useLoadedBusiness(slug)?.perks
  const mine = current?.businessSlug === slug ? current : null
  const coupon = code ? perks?.coupons.find((c) => c.code === code) : undefined
  // Items joining an order already placed take no offer.
  const picked = mine?.addTo ? null : code ? { label: coupon?.label ?? code, minBill: coupon?.minBill ?? 0 } : (perks?.billDiscount ?? null)

  const { data: quote } = useCartQuote(
    mine && picked
      ? {
          business: slug,
          items: orderLines(mine),
          serviceType: mine.service?.defaultMode ?? 'pickup',
          couponCode: code ?? undefined,
        }
      : null,
  )
  if (!picked) return null

  const left = Math.max(0, Math.ceil(picked.minBill - cartSubtotal(mine)))
  const priced = mine && left === 0 ? quote : undefined
  const error = (code && priced?.couponError) || null
  return {
    code,
    label: picked.label,
    minBill: picked.minBill,
    left,
    saved: error ? 0 : ((code ? priced?.couponDiscount : priced?.billDiscount) ?? 0),
    error,
  }
}
