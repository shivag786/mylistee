/**
 * Owner order-queue API (Phase 7.5). Service-layer rule: UI never calls the API
 * directly.
 */
import { apiClient } from '@/services/apiClient'
import type { Paginated } from '@/types/api'
import type { Order, OrderEditInput, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'

/** What the Orders page can narrow history down by. */
export interface OrderFilters {
  /** completed, cancelled or all. */
  status: string
  from?: string
  to?: string
  payment?: 'cash' | 'upi' | 'card' | 'credit' | 'online' | 'unpaid'
  service?: string
  source?: 'counter' | 'customer'
  q?: string
  sort?: 'newest' | 'oldest'
}

export const ownerOrderService = {
  list: (params?: { status?: string }): Promise<Order[]> =>
    apiClient.get<Order[]>('business/orders', { query: { status: params?.status || undefined } }),

  /** Orders page history: filtered on the server and fetched a page at a time. */
  search: (filters: OrderFilters, page: number): Promise<Paginated<Order>> =>
    apiClient.getPage<Order>('business/orders', {
      query: {
        status: filters.status,
        from: filters.from,
        to: filters.to,
        payment: filters.payment,
        service: filters.service,
        source: filters.source,
        q: filters.q?.trim() || undefined,
        sort: filters.sort,
        page,
        perPage: 30,
      },
    }),

  edit: (id: string, input: OrderEditInput): Promise<Order> => apiClient.patch<Order>(`business/orders/${id}`, input),

  setStatus: (
    id: string,
    status: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
    reason?: string,
    prepMinutes?: number,
  ): Promise<Order> =>
    apiClient.patch<Order>(`business/orders/${id}/status`, {
      prepMinutes,
      status,
      payment_method: paymentMethod ?? payment?.paid,
      payments: payment?.payments,
      customerPhone: payment?.customerPhone,
      customerName: payment?.customerName,
      reason: reason?.trim() || undefined,
    }),

  /** A few more minutes on the timer; the customer is told the new time. */
  addTime: (id: string, addMinutes: number): Promise<Order> =>
    apiClient.patch<Order>(`business/orders/${id}/timer`, { addMinutes }),

  /** The kitchen's progress: ready tells the customer to collect it. */
  kitchen: (id: string, status: 'queued' | 'preparing' | 'ready'): Promise<Order> =>
    apiClient.patch<Order>(`business/orders/${id}/kitchen`, { status }),

  /** Tables joined: this bill's items move into [into]. */
  merge: (id: string, into: string): Promise<Order> => apiClient.post<Order>(`business/orders/${id}/merge`, { into }),

  /** Some items (line id -> qty) move to a new bill at the same table. */
  split: (id: string, items: Record<string, number>): Promise<{ order: Order; newOrder: Order }> =>
    apiClient.post<{ order: Order; newOrder: Order }>(`business/orders/${id}/split`, { items }),
}
