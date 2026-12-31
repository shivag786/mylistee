/**
 * The bill behind /pay/{order}: opened from the cart, the orders page or the
 * shop's WhatsApp message, by a customer who may have no account. The shop's
 * own UPI is paid outside Listee, so this only tells the shop to look at its
 * bank; the shop alone marks a bill paid.
 */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import type { UpiState } from '@/features/owner/orderTypes'

export interface BillPay {
  shop: { name: string; slug: string | null; logo: string | null }
  token: string
  placedAt: string | null
  total: number
  amountDue: number
  state: 'due' | 'paid' | 'cancelled'
  items: { name: string; quantity: number; total: number }[]
  upi: { id: string; name: string } | null
  /** The shop's own ₹1 test bill. */
  demo?: boolean
  /** The shop answers on this page once it has checked its bank. */
  upiCheck?: boolean
  upiState?: UpiState | null
  /** What the shop said it received on its UPI. */
  upiPaid?: number
}

/** How often an unpaid bill looks for the shop's answer while it is open. */
const LOOK_AGAIN_MS = 5000

const key = (id: string) => ['bill-pay', id] as const

export function useBillPay(id: string) {
  return useQuery({
    queryKey: key(id),
    queryFn: () => apiClient.get<BillPay>(`pay/${id}`, { auth: false }),
    enabled: Boolean(id),
    retry: (count, err) => !(err instanceof ApiError && err.status === 404) && count < 2,
    refetchInterval: (q) => (q.state.data?.upiCheck && q.state.data.state === 'due' ? LOOK_AGAIN_MS : false),
  })
}

/** Paying now (the shop is asked to check its bank), or later after all. */
export function usePayWhen(id: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (when: 'now' | 'later') => apiClient.post<BillPay>(`pay/${id}`, { when }, { auth: false }),
    onSuccess: (bill) => {
      qc.setQueryData(key(id), bill)
      void qc.invalidateQueries({ queryKey: ['customer', 'orders'] })
    },
  })
}
