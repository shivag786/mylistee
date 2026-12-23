import { useLoadedBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { cartSubtotal, useCart, useCartCoupon } from '@/features/orders/cartStore'
import { orderLines } from '@/features/orders/orderLines'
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

/** The item total once the offer is off, to the paisa. */
export function afterOffer(subtotal: number, saved: number): number {
  return Math.max(0, Math.round((subtotal - saved) * 100) / 100)
}

/** Whether the cart has an offer line to show; the Menu button leaves room for it. */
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
