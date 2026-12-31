/**
 * Owner order-queue hooks (Phase 7.5). The active list polls every 5s so new
 * orders appear without a manual refresh (near-real-time; upgrade to websockets
 * later without changing callers).
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ownerOrderService } from '../services/orderService'
import type { Order, OrderEditInput, OrderStatusKey, PaymentInput, PaymentMethodKey } from '../orderTypes'

export const orderKeys = {
  list: (status: string) => ['owner', 'orders', status] as const,
}

export function useOwnerOrders(status = 'active') {
  return useQuery<Order[]>({
    queryKey: orderKeys.list(status),
    queryFn: () => ownerOrderService.list(status === 'active' ? undefined : { status }),
    refetchInterval: status === 'active' ? 5000 : false,
    refetchIntervalInBackground: true,
  })
}

export function useEditOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; input: OrderEditInput }) => ownerOrderService.edit(v.id, v.input),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
    },
  })
}

export function useOrderStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: Exclude<OrderStatusKey, 'placed'>; paymentMethod?: PaymentMethodKey; payment?: PaymentInput; reason?: string; prepMinutes?: number }) =>
      ownerOrderService.setStatus(v.id, v.status, v.paymentMethod, v.payment, v.reason, v.prepMinutes),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
    },
  })
}

/** UPI payments to check in the bank; quiet for staff who do not collect money. */
export function useUpiChecks(enabled = true) {
  return useQuery({
    queryKey: ['owner', 'orders', 'upi-checks'],
    queryFn: ownerOrderService.upiChecks,
    enabled,
    refetchInterval: 10_000,
    retry: false,
  })
}

export function useAnswerUpi() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { ids: string[]; received: boolean }) => ownerOrderService.answerUpi(v.ids, v.received),
    onSuccess: (checks) => {
      qc.setQueryData(['owner', 'orders', 'upi-checks'], checks)
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
    },
  })
}

export function useCompleteMany() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ownerOrderService.completeMany,
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner'] })
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
    },
  })
}

/** +N minutes on an order's timer. */
export function useAddTime() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; minutes: number }) => ownerOrderService.addTime(v.id, v.minutes),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
    },
  })
}

/** Food ready (or back to making). */
export function useKitchenStatus() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; status: 'queued' | 'preparing' | 'ready' }) => ownerOrderService.kitchen(v.id, v.status),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
    },
  })
}

export function useMergeOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; into: string }) => ownerOrderService.merge(v.id, v.into),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
    },
  })
}

export function useSplitOrder() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (v: { id: string; items: Record<string, number> }) => ownerOrderService.split(v.id, v.items),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
    },
  })
}
