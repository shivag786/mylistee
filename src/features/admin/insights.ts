/** Owner-panel insight pages: subscriptions, vendor health, QR scans. */
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import type { AnyGame } from '@/features/games/types'
import type { CustomerOffer } from '@/features/owner/services/redemptionService'
import { apiClient } from '@/services/apiClient'
import type { PlayTotals } from './types'

export interface PageInfo {
  page: number
  lastPage: number
  total: number
}

export interface SubscriptionRow {
  id: string
  shop: string | null
  shopId: string | null
  owner: string | null
  phone: string | null
  plan: string | null
  price: number
  interval: string
  status: string
  autoRenew: boolean
  startsAt: string | null
  endsAt: string | null
  daysLeft: number | null
}

export interface SubscriptionsData {
  summary: { active: number; expiringWeek: number; expiredMonth: number; freeShops: number }
  items: SubscriptionRow[]
  meta: PageInfo
}

export interface HealthRow {
  id: string
  name: string
  slug: string
  city: string | null
  category: string | null
  owner: string | null
  phone: string | null
  score: number
  issues: { key: string; label: string }[]
}

export interface HealthData {
  total: number
  issues: { key: string; label: string; count: number }[]
  items: HealthRow[]
  meta: PageInfo
}

export interface QrScansData {
  days: number
  totalScans: number
  uniqueCustomers: number
  shopsScanned: number
  shopsNotScanned: number
  allTimeScans: number
  series: { date: string; scans: number }[]
  topShops: { id: string; name: string; city: string | null; category: string | null; scans: number; customers: number }[]
  byCategory: { category: string; scans: number }[]
  byCity: { city: string; scans: number }[]
}

/** A shop that has, or once had, the wheel or a game. */
export interface PlayShop {
  id: string
  name: string
  city: string | null
  /** The wheel or a game runs now. */
  on: boolean
  plays: number
  won: number
  taken: number
}

/** The days the numbers are for; the first one is where the page starts. */
export const PLAY_PERIODS = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: '7d', label: '7 days' },
  { value: 'all', label: 'All time' },
] as const

export type PlayPeriod = (typeof PLAY_PERIODS)[number]['value']

export interface ShopGame {
  game: AnyGame
  name: string
  /** `later`: set for a later start. */
  state: 'on' | 'later' | 'stopped' | 'never'
  /** The shop's hours: it is on, but nobody can play while the shop is closed. */
  openNow: boolean
  startsAt: string | null
  /** null = every day until it is stopped. */
  endsAt: string | null
  plays: number
  lastPlayedAt: string | null
  people: number
  won: number
  taken: number
}

/** A prize as the shop sees it, without the code that claims it. */
export type PlayWinner = Omit<CustomerOffer, 'code' | 'canGiveLate'> & { demo: boolean }

export type PlayResult = 'all' | 'waiting' | 'taken'

export interface ShopPlays {
  shop: { id: string; name: string; city: string | null }
  games: ShopGame[]
  counts: Record<PlayResult, number>
  winners: PlayWinner[]
  page: { current: number; last: number; total: number }
}

type Q = Record<string, string | number | undefined>
const clean = (q: Q) => Object.fromEntries(Object.entries(q).filter(([, v]) => v !== undefined && v !== '')) as Record<string, string | number>

export const useAdminSubscriptions = (q: { status: string; search?: string; page: number }) =>
  useQuery({
    queryKey: ['admin', 'subscriptions', q] as const,
    queryFn: () => apiClient.get<SubscriptionsData>('admin/subscriptions', { query: clean(q) }),
    placeholderData: keepPreviousData,
  })

export const useVendorHealth = (q: { issue?: string; search?: string; page: number }) =>
  useQuery({
    queryKey: ['admin', 'vendor-health', q] as const,
    queryFn: () => apiClient.get<HealthData>('admin/vendor-health', { query: clean(q) }),
    placeholderData: keepPreviousData,
  })

export const useQrScans = (days: number) =>
  useQuery({
    queryKey: ['admin', 'qr-scans', days] as const,
    queryFn: () => apiClient.get<QrScansData>('admin/qr-scans', { query: { days } }),
    placeholderData: keepPreviousData,
  })

export const useAdminPlays = (period: PlayPeriod) =>
  useQuery({
    queryKey: ['admin', 'plays', 'shops', period] as const,
    queryFn: () => apiClient.get<{ totals: PlayTotals; shops: PlayShop[] }>('admin/plays', { query: { period } }),
    placeholderData: keepPreviousData,
  })

/** One shop's games and winners. Another shop starts empty; another filter or page keeps the old one on screen. */
export const useAdminShopPlays = (shop: string, q: { period: PlayPeriod; game?: AnyGame; result: PlayResult; page: number }) =>
  useQuery({
    queryKey: ['admin', 'plays', 'shop', shop, q] as const,
    queryFn: () => apiClient.get<ShopPlays>(`admin/plays/${shop}`, { query: clean(q) }),
    placeholderData: (old, oldQuery) => (oldQuery?.queryKey[3] === shop ? old : undefined),
  })

/** "9876543210" → a wa.me link with a ready message. */
export function whatsappLink(phone: string | null, text: string): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  if (digits.length < 10) return null
  const full = digits.length === 10 ? `91${digits}` : digits
  return `https://wa.me/${full}?text=${encodeURIComponent(text)}`
}
