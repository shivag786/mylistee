/**
 * Customer business discovery — now live against the Laravel API
 * (document/phase/11 GET /businesses). Home / Nearby / Search all read through
 * here via the service layer.
 */
import { apiClient } from '@/services/apiClient'
import type { Paginated } from '@/types/api'
import type { Business, BusinessCategory } from '../types'

export type DiscoveryParams = {
  lat?: number
  lng?: number
  /** Limits the list to one city. Distance still orders what comes back. */
  city?: string
  category?: string
  search?: string
  sort?: 'newest' | 'rating' | 'name' | 'nearest'
  verified?: 1
  /** Shops the admin put on top (Shop of the day). */
  featured?: 1
  new?: 1
  /** Homepage rows: only shops with a live offer, visible product, or combo. */
  withContent?: 1
  perPage?: number
}

export type NearbyParams = DiscoveryParams

export const businessService = {
  /** Generic discovery list — used by the home rows (recommended / new). */
  async list(params: DiscoveryParams = {}): Promise<Business[]> {
    return apiClient.get<Business[]>('businesses', { query: params })
  },

  /** One page of the list, with how many shops there are in all. */
  page: (params: DiscoveryParams): Promise<Paginated<Business>> => apiClient.getPage<Business>('businesses', { query: params }),

  async getNearby(params: NearbyParams = {}): Promise<Business[]> {
    const sort = params.sort ?? (params.lat && params.lng ? 'nearest' : 'newest')
    return apiClient.get<Business[]>('businesses', {
      query: { ...params, sort },
    })
  },

  async search(term: string): Promise<Business[]> {
    return apiClient.get<Business[]>('businesses', { query: { search: term, sort: 'rating' } })
  },

  /** Public business categories (home chips / search filter). */
  async categories(): Promise<BusinessCategory[]> {
    return apiClient.get<BusinessCategory[]>('categories')
  },
}
