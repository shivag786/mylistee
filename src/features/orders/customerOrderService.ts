/**
 * Customer order API (Phase 7.5).
 */
import { apiClient } from '@/services/apiClient'
import type { Order, PaymentMethodKey } from '@/features/owner/orderTypes'
import type { ServiceType } from './serviceTypes'

export interface PlaceOrderPayload {
  business: string
  items: { type: 'product' | 'combo'; id: string; quantity: number; variant?: string; addons?: string[] }[]
  coinsToUse?: number
  note?: string
  /** How the order is served (Phase 7.6). Omit ⇒ backend uses the shop's default. */
  serviceType?: ServiceType
  /** Table uuid for a dine-in order (optional — "order to the waiter" leaves it out). */
  table?: string
  /** The table came from its scanned QR, not picked in the cart. */
  tableScanned?: boolean
  /** Delivery address (required when serviceType is 'delivery'). */
  serviceAddress?: string
  /** Home delivery: the number the shop calls (required for delivery). */
  deliveryPhone?: string
  /** Home delivery: the map pin, when the customer set one. Sent as a pair. */
  deliveryLat?: number
  deliveryLng?: number
  /** Pay online now, or cash at the counter. Omit ⇒ cash, as before. */
  paymentChoice?: PaymentMethodKey
  /** A coupon the customer applied. */
  couponCode?: string
  /** A later pickup time (ISO 8601). Omit ⇒ as soon as possible. */
  pickupAt?: string
}

/** Everything Razorpay Checkout needs, straight from the server. */
export interface OrderCheckoutSession {
  keyId: string
  orderId: string
  /** In paise, exactly as Razorpay wants it. */
  amount: number
  currency: string
  name: string
  description: string
  logo: string | null
  themeColor: string | null
  prefill?: { name?: string; email?: string; contact?: string }
}

export interface VerifyOrderPaymentPayload {
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}

export const customerOrderService = {
  place: (payload: PlaceOrderPayload): Promise<Order> => apiClient.post<Order>('orders', payload),
  /** More on an order still new or being made; the extra is paid at the counter. */
  addItems: (orderId: string, items: PlaceOrderPayload['items']): Promise<Order> =>
    apiClient.post<Order>(`orders/${orderId}/items`, { items }),
  list: (): Promise<Order[]> => apiClient.get<Order[]>('orders'),
  /** One order, with the shop's GSTIN and address for the tax invoice. */
  get: (id: string): Promise<Order> => apiClient.get<Order>(`orders/${id}`),

  /** Open Checkout for an order's online share. */
  startPayment: (orderId: string): Promise<OrderCheckoutSession> =>
    apiClient.post<OrderCheckoutSession>(`orders/${orderId}/payment`),

  /** Hand Checkout's signed response to the server, which alone decides it paid. */
  verifyPayment: (orderId: string, payload: VerifyOrderPaymentPayload): Promise<Order> =>
    apiClient.post<Order>(`orders/${orderId}/payment/verify`, payload),

  /** The customer closed the window: withdraw the unpaid order, return its coins. */
  releasePayment: (orderId: string): Promise<Order> =>
    apiClient.post<Order>(`orders/${orderId}/payment/release`),
}

/** A dish a suggestion offers (smallest size pre-picked for one-tap add). */
export interface SuggestedDish {
  id: string
  name: string
  price: number
  imageUrl: string | null
  foodType: string | null
  hasOptions: boolean
  variant: { id: string; name: string } | null
}

/** The cart line a suggestion changes. */
export interface SuggestionTarget {
  type: 'product'
  id: string
  variant: string | null
  addons: string[]
}

export type Suggestion =
  | { kind: 'addon'; for: SuggestionTarget; addon: { id: string; name: string; price: number }; label: string; price: number }
  | { kind: 'upgrade'; for: SuggestionTarget; variant: { id: string; name: string }; label: string; price: number }
  | { kind: 'item'; reason: 'pairs' | 'target' | 'together' | 'wait'; label: string; product: SuggestedDish }

export const suggestionService = {
  /** For a cart (guests too). */
  forCart: (business: string, items: PlaceOrderPayload['items']): Promise<Suggestion[]> =>
    apiClient.post<{ suggestions: Suggestion[] }>('orders/suggest', { business, items }).then((r) => r.suggestions),
  /** "While you wait" picks for an order still being made. */
  forOrder: (orderId: string): Promise<Suggestion[]> =>
    apiClient.get<{ suggestions: Suggestion[] }>(`orders/${orderId}/suggestions`).then((r) => r.suggestions),
}
