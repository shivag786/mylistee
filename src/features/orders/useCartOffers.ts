import { useLoadedBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { shopDeals } from '@/features/businesses/shopDeals'
import { hasCartGoal, suggestCoupon, useShopOffer } from '@/features/rewards/useShopOffer'
import { cartSubtotal, useCart } from './cartStore'

/** What there is to say about this shop's offers beside the cart; null = nothing. */
export function useCartOffers(slug: string) {
  const current = useCart()
  const loaded = useLoadedBusiness(slug)
  const offer = useShopOffer(slug)
  // Items joining an order already placed take no offer.
  if (!current || current.businessSlug !== slug || current.addTo) return null
  const subtotal = cartSubtotal(current)
  const menu = loaded?.business?.menu ?? []
  const deals = shopDeals(menu, loaded?.perks)
  const goal = hasCartGoal(offer) ? offer : null
  const suggestion = goal ? null : suggestCoupon(loaded?.perks, subtotal)
  return goal || suggestion || deals.length > 0 ? { shop: current.businessName, subtotal, menu, perks: loaded?.perks, count: deals.length, goal, suggestion } : null
}

/** The cart bar is taller while it tells an offer; the Menu button leaves room for it. */
export function useHasCartOffers(slug: string): boolean {
  return useCartOffers(slug) !== null
}
