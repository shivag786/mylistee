/** How customers pay this shop, and how long a second order joins the first bill. Owner only. */
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import type { ListeePayBlocker } from './types'

export interface PayWaySettings {
  cash: boolean
  upi: {
    on: boolean
    id: string | null
    name: string | null
    /** UPI bills turn paid without the shop checking its bank. */
    autoPaid: boolean
  }
  listeePay: { on: boolean; blocker: ListeePayBlocker | null; feePercent: number }
  /** 0: a second order is always a new bill. */
  repeatMinutes: number
  repeatChoices: number[]
}

export interface PayWayChange {
  cash?: boolean
  upi?: boolean
  autoPaid?: boolean
  repeatMinutes?: number
}

const KEY = ['owner', 'pay-ways'] as const

export function usePayWays() {
  return useQuery({ queryKey: KEY, queryFn: () => apiClient.get<PayWaySettings>('business/pay-ways') })
}

function useSaved<A>(fn: (args: A) => Promise<PayWaySettings>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (ways) => {
      qc.setQueryData(KEY, ways)
      void qc.invalidateQueries({ queryKey: ['pos-billing'] })
      void qc.invalidateQueries({ queryKey: ['owner', 'service-settings'] })
      void qc.invalidateQueries({ queryKey: ['owner', 'orders', 'upi-checks'] })
    },
  })
}

export const useSavePayWays = () => useSaved((change: PayWayChange) => apiClient.put<PayWaySettings>('business/pay-ways', change))

/** Where the shop's UPI money goes: a new ID needs the owner's login PIN. */
export const useSaveUpi = () =>
  useSaved((v: { upiId: string | null; upiName: string | null; pin: string }) => apiClient.put<PayWaySettings>('business/upi', v))
