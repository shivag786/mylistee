/** The top of the customer home page: hero dishes + shop stories (GET /home/spotlight). */
import { apiClient } from '@/services/apiClient'

export interface SpotlightDish {
  id: string
  name: string
  imageUrl: string | null
  price: number
  strikePrice: number | null
  /** "30% off", "Today's special", "Bestseller", … */
  label: string | null
}

export interface HeroDish extends SpotlightDish {
  business: {
    slug: string
    name: string
    logoUrl: string | null
    distanceMeters: number | null
    isFollowed: boolean
  }
}

export type StoryKind = 'deal' | 'spin' | 'special' | 'combo'

export interface ShopStory {
  slug: string
  name: string
  logoUrl: string | null
  coverUrl: string | null
  isFollowed: boolean
  distanceMeters: number | null
  /** Something new today (deal / spin / special / new combo). */
  hasNews: boolean
  kind: StoryKind | null
  headline: string | null
  items: SpotlightDish[]
}

export interface HomeSpotlight {
  hero: HeroDish[]
  stories: ShopStory[]
}

/** Something anyone can use at a shop today: a code, a bill discount, a loyalty reward or a free spin. */
export interface CouponTicket {
  kind: 'code' | 'bill' | 'loyalty' | 'spin'
  /** "₹75 off" */
  label: string
  code: string | null
  minBill: number | null
  /** Loyalty: which order earns it. */
  atOrder: number | null
  /** Spin: when the wheel opens later today; null = open now. */
  startsAt: string | null
  endsAt: string | null
  business: { slug: string; name: string; distanceMeters: number | null }
}

/** A dish word shops here sell, with a real photo; tapping it searches `word`. */
export interface Craving {
  word: string
  name: string
  imageUrl: string
  shops: number
}

export const homeService = {
  spotlight: (params: { city?: string; lat?: number; lng?: number }): Promise<HomeSpotlight> =>
    apiClient.get<HomeSpotlight>('home/spotlight', { query: { city: params.city, lat: params.lat, lng: params.lng } }),
  coupons: (params: { city?: string; limit?: number }): Promise<CouponTicket[]> =>
    apiClient.get<CouponTicket[]>('home/coupons', { query: params }),
  cravings: (params: { city?: string; limit?: number }): Promise<Craving[]> =>
    apiClient.get<Craving[]>('home/cravings', { query: params }),
}
