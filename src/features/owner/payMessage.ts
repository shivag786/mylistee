import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import type { Order } from './orderTypes'

/**
 * Payment message on WhatsApp: the shop's choice and the send button.
 * off = never; button = a "WhatsApp bill" button on unpaid orders;
 * auto = also sent by itself when a counter bill with a mobile is saved unpaid.
 * The customer gets the amount and a Pay button (listee.org/pay/{order}, UPI).
 */
export type PayMessageMode = 'off' | 'button' | 'auto'

export interface PayMessageSettings {
  mode: PayMessageMode
  /** The shop has a UPI ID, so the customer can pay from the link. */
  upiReady: boolean
  /** Listee has the payment template approved and switched on. */
  ready: boolean
}

const KEY = ['owner', 'payment-message'] as const

export function usePayMessage() {
  return useQuery({
    queryKey: KEY,
    queryFn: () => apiClient.get<PayMessageSettings>('business/payment-message'),
    staleTime: 60_000,
  })
}

export function useSavePayMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (mode: PayMessageMode) => apiClient.put<PayMessageSettings>('business/payment-message', { mode }),
    onSuccess: (data) => {
      qc.setQueryData(KEY, data)
      toast.success('Payment message saved')
    },
    onError: (err) => toast.error(errorText(err)),
  })
}

export function errorText(err: unknown): string {
  return err instanceof ApiError ? err.message : err instanceof Error ? err.message : MESSAGES.errors.generic
}

/** Is there something to ask for on this order, and a number to send it to? */
export function canAskPayment(order: Pick<Order, 'status' | 'hasMobile' | 'paidOnline' | 'amountDue' | 'total'>): boolean {
  const open = order.status === 'placed' || order.status === 'confirmed'
  const due = order.amountDue ?? order.total
  return open && !!order.hasMobile && due > 0
}
