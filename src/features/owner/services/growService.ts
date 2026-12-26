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

/** The hours of the day and the daily count of a wheel prize. Absent on an older API. */
interface PrizeTimes {
  /** Its exact last moment. */
  until?: string
  from?: string | null
  to?: string | null
  perDay?: number | null
}

export interface GrowPrize extends PrizeTimes {
  id: string
  title: string
  endsAt: string | null
  wins: number
  /** Still to be won today; null = no count. */
  leftToday?: number | null
}

export type BetterLuck = 'off' | 'rarely' | 'sometimes'

export interface GrowSummary {
  combos: GrowCombo[]
  offers: GrowOffer[]
  spin: {
    minPrizes: number
    running: boolean
    /** It can be turned right now: the shop is open and a prize can be won. */
    openNow?: boolean
    /** When it can be turned next, while it can not now. */
    opensAt?: string | null
    /** The shop's hours, which the wheel keeps; null = none given, so all day. */
    hours?: { from: string; to: string } | null
    /** "Better luck next time" on the wheel. */
    betterLuck?: BetterLuck
    betterLuckChoices?: BetterLuck[]
    /** When the wheel stops; null while it is off. Absent on an older API. */
    endsAt?: string | null
    /** Till when a prize won right now works. */
    prizeUntil?: string
    prizes: GrowPrize[]
    /** Prizes set for a coming day. */
    upcoming: ({ id: string; title: string; startsAt: string; endsAt: string; begins?: string } & PrizeTimes)[]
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
  setBetterLuck: (level: BetterLuck) => apiClient.post<GrowSummary>('business/grow/better-luck', { level }),
  stop: (type: GrowStopType, id: string) =>
    apiClient.post<GrowSummary>('business/grow/stop', { type, id }),
}
