/**
 * Owner service-mode + dining-table API (Phase 7.6). Service-layer rule: UI never
 * calls the API directly. Covers which fulfilment modes the shop offers, its
 * delivery fee, and CRUD for dine-in tables (each with a derived scan URL).
 */
import { apiClient } from '@/services/apiClient'
import type { ServiceType } from '@/features/orders/serviceTypes'

/** How the shop takes payment for orders. */
export type PaymentMode = 'full' | 'partial'

/** A cafe with tables, or a stall / cart / vending-zone counter without them. */
export type ShopLayout = 'tables' | 'counter'

/** Mirrors BusinessServiceSetting::PREP_MIN / PREP_MAX. */
export const PREP_MIN = 1
export const PREP_MAX = 180

export interface ServiceSettings {
  modes: ServiceType[]
  defaultMode: ServiceType
  deliveryFee: number
  paymentMode: PaymentMode
  /** Share taken online up front when paymentMode is 'partial'. 10-90. */
  partialPercent: number
  codEnabled: boolean
  layout: ShopLayout
  /** The usual making time, pre-picked when an order is accepted. */
  prepMinutes: number
  /** The customer sees a live "ready in" countdown. */
  showCountdown: boolean
  /** The customer may pick a later pickup time. */
  pickupLater: boolean
  /** Ring once on the Orders page when an order runs late. */
  lateRing: boolean
  /** The timer on the shop's Orders page (off by default). */
  shopTimer?: boolean
}

export interface ServiceSettingsInput {
  modes: ServiceType[]
  defaultMode: ServiceType
  deliveryFee: number
  /** Optional, so saving service modes alone leaves payment choices alone. */
  paymentMode?: PaymentMode
  partialPercent?: number
  codEnabled?: boolean
  layout?: ShopLayout
  prepMinutes?: number
  showCountdown?: boolean
  pickupLater?: boolean
  lateRing?: boolean
  shopTimer?: boolean
}

export interface OwnerTable {
  id: string
  label: string
  capacity: number | null
  sortOrder: number
  scanCount: number
  status: 'active' | 'inactive'
  /** The URL its QR encodes: {profile}?table={uuid}. */
  qrUrl: string | null
}

export interface TableInput {
  label: string
  capacity?: number | null
  status?: 'active' | 'inactive'
}

export const serviceSettingsService = {
  getSettings: (): Promise<ServiceSettings> => apiClient.get<ServiceSettings>('business/service-settings'),

  updateSettings: (input: ServiceSettingsInput): Promise<ServiceSettings> =>
    apiClient.put<ServiceSettings>('business/service-settings', input),

  listTables: (): Promise<OwnerTable[]> => apiClient.get<OwnerTable[]>('business/tables'),

  createTable: (input: TableInput): Promise<OwnerTable> =>
    apiClient.post<OwnerTable>('business/tables', input),

  updateTable: (id: string, input: TableInput): Promise<OwnerTable> =>
    apiClient.put<OwnerTable>(`business/tables/${id}`, input),

  deleteTable: (id: string): Promise<void> => apiClient.delete(`business/tables/${id}`).then(() => undefined),
}

/** The six kinds of suggestion customers can see. Mirrors BusinessServiceSetting::UPSELL_KINDS. */
export const UPSELL_KINDS = ['addons', 'upgrade', 'wait', 'pairs', 'target', 'together'] as const
export type UpsellKind = (typeof UPSELL_KINDS)[number]

/** Set once by the shop; every customer then sees the suggestions. */
export interface UpsellSetup {
  switches: Record<UpsellKind, boolean>
  /** Dish ids offered "while you wait" (up to 8). */
  waitItems: string[]
  /** Per dish: what goes well with it (up to 4 each). */
  pairs: { productId: string; pairsWith: string[] }[]
}

export const upsellService = {
  get: (): Promise<UpsellSetup> => apiClient.get<UpsellSetup>('business/upsell'),
  save: (input: Partial<UpsellSetup>): Promise<UpsellSetup> => apiClient.put<UpsellSetup>('business/upsell', input),
}
