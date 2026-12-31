/**
 * Owner order-queue API (Phase 7.5). Service-layer rule: UI never calls the API
 * directly.
 */
import { apiClient } from '@/services/apiClient'
import type { Paginated, PaginationMeta } from '@/types/api'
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

/** Totals over the whole filtered history (every page), from the server. */
export interface OrderSummary {
  /** Bills that were not cancelled. */
  orders: number
  sales: number
  /** Not paid yet. */
  due: number
  /** cash, upi, card, credit (khata), online, app. */
  payments: { method: string; label: string; orders: number; amount: number }[]
}

export interface CompletedMany {
  done: string[]
  /** The money taken now. */
  amount: number
  skipped: { id: string; token: string | null; reason: string }[]
}

/** Payments to the shop's own UPI that wait for its word. */
export interface UpiChecks {
  waiting: Order[]
  /** Asked on an earlier day and never answered. */
  old: Order[]
  /** Checked by hand today. */
  today: number
  week: { checked: number; missing: number; missingAmount: number }
  /** The shop marks UPI bills paid without checking: nothing is asked. */
  autoPaid: boolean
  /** Many checks today and Listee Pay is not on. */
  suggestListeePay: boolean
}

export type OrderSearchPage = Paginated<Order> & { meta: PaginationMeta & { summary?: OrderSummary } }

export const ownerOrderService = {
  list: (params?: { status?: string }): Promise<Order[]> =>
    apiClient.get<Order[]>('business/orders', { query: { status: params?.status || undefined } }),

  /** Orders page history: filtered on the server and fetched a page at a time. */
  search: (filters: OrderFilters, page: number): Promise<OrderSearchPage> =>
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

  /** Many orders paid and done in one tap; one that can not be closed never stops the others. */
  completeMany: (orders: { id: string; payment_method: PaymentMethodKey }[]): Promise<CompletedMany> =>
    apiClient.post<CompletedMany>('business/orders/complete', { orders }),

  /** Payments to the shop's own UPI it still has to find in its bank. */
  upiChecks: (): Promise<UpiChecks> => apiClient.get<UpiChecks>('business/orders/upi-checks'),

  /** The shop looked at its bank: the money is there, or it is not. */
  answerUpi: (orders: string[], received: boolean): Promise<UpiChecks> =>
    apiClient.post<UpiChecks>('business/orders/upi-checks', { orders, received }),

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
