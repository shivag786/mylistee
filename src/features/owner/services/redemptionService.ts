/** Reward redemption API for the business owner (document/phase/11 §Redemption). */
import type { AnyGame } from '@/features/games/types'
import { apiClient } from '@/services/apiClient'

export interface RedemptionReward {
  id: string
  code: string
  title: string
  rewardValue: string | null
  status: 'active' | 'redeemed' | 'expired'
  customerName: string | null
  wonAt: string | null
  expiresAt: string | null
  redeemedAt: string | null
}

export type OfferTab = 'waiting' | 'taken'
/** `open`: every offer that still works, whichever day it was won. */
export type OfferPeriod = 'today' | 'yesterday' | 'week' | 'custom' | 'open'

export interface OfferFilters {
  tab: OfferTab
  period: OfferPeriod
  game?: AnyGame
  page: number
  /** YYYY-MM-DD, both with `custom`. */
  from?: string
  to?: string
}

/** An offer a customer got, as the shop sees it. */
export interface CustomerOffer {
  id: string
  /** The same as on the customer's phone. */
  code: string
  title: string
  normalPrice: number | null
  payPrice: number | null
  /** What it was won in: "Spin & win", "Burger Tower"… */
  from: string | null
  customerName: string | null
  /** Masked by the server: "XXXXXXX210". */
  customerPhone: string | null
  /** The whole number, for the eye button. Absent on an older API. */
  customerPhoneFull?: string | null
  status: RedemptionReward['status']
  /** It ended not long ago: the shop may still give it. */
  canGiveLate: boolean
  wonAt: string | null
  expiresAt: string | null
  takenAt: string | null
}

export interface CustomerOffers {
  from: string | null
  to: string | null
  today: string
  counts: Record<OfferTab, number>
  /** Won on other days than these, and still good. */
  stillOpen: number
  offers: CustomerOffer[]
  page: { current: number; last: number; total: number }
}

export const redemptionService = {
  async offers({ page, ...filters }: OfferFilters): Promise<CustomerOffers> {
    const query = new URLSearchParams({ ...filters, page: String(page) })
    return apiClient.get<CustomerOffers>(`business/customer-offers?${query}`)
  },

  async find(code: string): Promise<CustomerOffer> {
    return apiClient.post<CustomerOffer>('business/customer-offers/find', { code })
  },

  async take(id: string): Promise<CustomerOffer> {
    return apiClient.post<CustomerOffer>(`business/customer-offers/${id}/taken`)
  },

  /** Preview a code before redeeming (throws ApiError with reason if invalid). */
  async verify(code: string): Promise<RedemptionReward> {
    return apiClient.post<RedemptionReward>('business/redeem/verify', { code })
  },

  /** Mark a reward redeemed. */
  async redeem(code: string): Promise<RedemptionReward> {
    return apiClient.post<RedemptionReward>('business/redeem', { code })
  },

  async history(): Promise<RedemptionReward[]> {
    return apiClient.get<RedemptionReward[]>('business/redemptions')
  },
}
