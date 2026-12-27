/** Everything the city part of the home page reads. All of it public; nothing here needs a sign-in. */
import { useQuery } from '@tanstack/react-query'
import { businessService } from '@/features/businesses/services/businessService'
import type { Business } from '@/features/businesses/types'
import type { Coords } from '@/features/businesses/hooks/useUserLocation'
import { comboFeedService } from '@/features/combos/comboFeedService'
import { homeService } from '@/features/home/homeService'

const STALE = 5 * 60_000
const PAGE = 50
/** A shop farther than this is not "near me" (metres). */
const NEAR_LIMIT = 100_000

const same = (a: string | null | undefined, b: string) => (a ?? '').trim().toLowerCase() === b.trim().toLowerCase()

/** The city's shops: all of them, or those that match a search. With coords, nearest first. */
export function useCityShops(city: string | null, search: string, coords: Coords | null) {
  const term = search.trim()
  return useQuery({
    queryKey: ['home', 'shops', city, term, coords],
    enabled: !!city,
    staleTime: STALE,
    queryFn: async () => {
      const page = await businessService.page({
        city: city!,
        search: term || undefined,
        lat: coords?.lat,
        lng: coords?.lng,
        sort: coords ? 'nearest' : undefined,
        perPage: PAGE,
      })
      // Shops with no city set ride along in the feed; this page is about one city.
      return { shops: page.items.filter((b) => same(b.city, city!)), hasMore: page.meta.total > PAGE }
    },
    // Keep the list on screen while a search or location comes in, never across cities.
    placeholderData: (prev, query) => (query?.queryKey[2] === city ? prev : undefined),
  })
}

const useCityQuery = <T,>(what: string, city: string | null, enabled: boolean, load: (city: string) => Promise<T>) =>
  useQuery<T>({ queryKey: ['home', what, city], enabled: enabled && !!city, staleTime: STALE, queryFn: () => load(city!) })

export const useCravings = (city: string | null, on: boolean) => useCityQuery('cravings', city, on, (c) => homeService.cravings({ city: c, limit: 8 }))
export const useCoupons = (city: string | null, on: boolean) => useCityQuery('coupons', city, on, (c) => homeService.coupons({ city: c, limit: 8 }))
export const useCityCombos = (city: string | null, on: boolean) => useCityQuery('combos', city, on, (c) => comboFeedService.list({ city: c, limit: 3 }))
export const useCityDishes = (city: string | null, on: boolean) => useCityQuery('dishes', city, on, async (c) => (await homeService.spotlight({ city: c })).hero.slice(0, 4))

/** The shop the admin featured in this city; several take turns, a day each. */
export const useShopOfTheDay = (city: string | null, on: boolean) =>
  useCityQuery('featured', city, on, async (c) => {
    const shops = (await businessService.list({ city: c, featured: 1, sort: 'name' })).filter((b) => same(b.city, c))
    return shops[Math.floor(Date.now() / 86_400_000) % Math.max(shops.length, 1)] ?? null
  })

/** The city of the closest shop, or null when none is around. */
export async function cityNear(coords: Coords): Promise<string | null> {
  const [first] = await businessService.getNearby({ ...coords, sort: 'nearest', perPage: 1 })
  return first?.city && first.distanceMeters !== null && first.distanceMeters <= NEAR_LIMIT ? first.city.trim() : null
}

export type ShopFilter = 'open' | 'spin' | 'offer' | 'order'

export const SHOP_FILTERS: { key: ShopFilter; name: string; test: (b: Business) => boolean }[] = [
  { key: 'open', name: 'Open now', test: (b) => b.isOpen },
  { key: 'spin', name: 'Free spin', test: (b) => b.spinAvailable },
  { key: 'offer', name: 'Has offers', test: (b) => b.offerCount > 0 || !!b.perk },
  { key: 'order', name: 'Orders online', test: (b) => !b.ordersPaused },
]

/** Open shops lead, then those with a wheel, then those with a dish photo. */
export const byInterest = (a: Business, b: Business) => {
  const rank = (s: Business) => (s.isOpen ? 4 : 0) + (s.spinAvailable ? 2 : 0) + (s.previewImage ? 1 : 0)
  return rank(b) - rank(a)
}
