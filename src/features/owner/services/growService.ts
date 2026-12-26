/**
 * Grow page: what is running (combos, menu offers, coupon codes, spin prizes),
 * how many people used each, and a one-tap stop. Creating goes through the AI
 * advisor (approve), the combo builder, promotions and offers as before.
 */
import type { AnyGame } from '@/features/games/types'
import type { PlayTimes } from '@/features/owner/prizeTime'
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
  /** Its exact last moment; null = every day until it is stopped. */
  until?: string | null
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
    times: PlayTimes
    /** "Better luck next time" on the wheel. */
    betterLuck?: BetterLuck
    betterLuckChoices?: BetterLuck[]
    /** When the wheel stops; null while it is off, and when it runs until it is stopped. Absent on an older API. */
    endsAt?: string | null
    /** Till when a prize won right now works. */
    prizeUntil?: string
    prizes: GrowPrize[]
    /** Prizes set for a coming day. */
    upcoming: ({ id: string; title: string; startsAt: string; endsAt: string | null; begins?: string } & PrizeTimes)[]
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
  /** Put the last day's prizes back on the wheel, every day until they are stopped. */
  spinAgain: () => apiClient.post<GrowSummary>('business/grow/spin-again'),
  setBetterLuck: (level: BetterLuck) => apiClient.post<GrowSummary>('business/grow/better-luck', { level }),
  /** What runs now stays, every day until it is stopped. */
  keepOn: (game: AnyGame) => apiClient.post<unknown>(`business/games/${game}/keep`),
  /** 1 = Monday … 7 = Sunday; null = none. For the wheel and every game. */
  setOffDay: (day: number | null) => apiClient.post<PlayTimes>('business/games/off-day', { day }),
  stop: (type: GrowStopType, id: string) =>
    apiClient.post<GrowSummary>('business/grow/stop', { type, id }),
}
