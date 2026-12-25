/**
 * Grow page: what is running (combos, menu offers, coupon codes, spin prizes),
 * how many people used each, and a one-tap stop. Creating goes through the AI
 * advisor (approve), the combo builder, promotions and offers as before.
 */
import { apiClient } from '@/services/apiClient'

export interface GrowCombo {
  id: string
  name: string
  price: number
  endsAt: string | null
  orders: number
  sold: number
  revenue: number
}

export interface GrowOffer {
  kind: 'promotion' | 'coupon'
  id: string
  name: string
  item: string | null
  /** False while a scheduled / happy-hour offer waits for its time. */
  live: boolean
  endsAt: string | null
  orders: number
  sold: number
}

export interface GrowPrize {
  id: string
  title: string
  endsAt: string | null
  wins: number
}

export interface GrowSummary {
  combos: GrowCombo[]
  offers: GrowOffer[]
  spin: {
    minPrizes: number
    running: boolean
    /** When the wheel stops; null while it is off. Absent on an older API. */
    endsAt?: string | null
    /** Till when a prize won right now works. */
    prizeUntil?: string
    prizes: GrowPrize[]
    /** Prizes set for a coming day. */
    upcoming: { id: string; title: string; startsAt: string; endsAt: string }[]
    /** Names of the last day's prizes that are not on the wheel now. */
    again: string[]
    spins: number
    spinsToday: number
    players: number
  }
}

export type GrowStopType = 'combo' | 'promotion' | 'coupon' | 'prize'

export const growService = {
  get: () => apiClient.get<GrowSummary>('business/grow'),
  /** Put the last day's prizes back on the wheel, for today. */
  spinAgain: () => apiClient.post<GrowSummary>('business/grow/spin-again'),
  stop: (type: GrowStopType, id: string) =>
    apiClient.post<GrowSummary>('business/grow/stop', { type, id }),
}
