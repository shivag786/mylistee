/**
 * Owner order-queue API (Phase 7.5). Service-layer rule: UI never calls the API
 * directly.
 */
import { apiClient } from '@/services/apiClient'
import type { Order, OrderEditInput, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'

export const ownerOrderService = {
  list: (params?: { status?: string }): Promise<Order[]> =>
    apiClient.get<Order[]>('business/orders', { query: { status: params?.status || undefined } }),

  edit: (id: string, input: OrderEditInput): Promise<Order> => apiClient.patch<Order>(`business/orders/${id}`, input),

  setStatus: (
    id: string,
    status: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
  ): Promise<Order> =>
    apiClient.patch<Order>(`business/orders/${id}/status`, {
      status,
      payment_method: paymentMethod ?? payment?.paid,
      payments: payment?.payments,
      customerPhone: payment?.customerPhone,
      customerName: payment?.customerName,
    }),

  /** Tables joined: this bill's items move into [into]. */
  merge: (id: string, into: string): Promise<Order> => apiClient.post<Order>(`business/orders/${id}/merge`, { into }),

  /** Some items (line id -> qty) move to a new bill at the same table. */
  split: (id: string, items: Record<string, number>): Promise<{ order: Order; newOrder: Order }> =>
    apiClient.post<{ order: Order; newOrder: Order }>(`business/orders/${id}/split`, { items }),
}
