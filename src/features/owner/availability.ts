/** Owner Settings → shop availability: close for a while, reopen, pause orders. */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { ownerKeys } from './hooks/useOwner'
import type { OwnerBusiness } from './types'

export const availabilityService = {
  close: (hours: number, note?: string) => apiClient.post<OwnerBusiness>('business/close', { hours, note }),
  reopen: () => apiClient.post<OwnerBusiness>('business/reopen'),
  pauseOrders: (paused: boolean) => apiClient.put<OwnerBusiness>('business/orders-paused', { paused }),
  /** One kind of customer order on or off, leaving the other as it is. */
  switchOrders: (change: { online?: boolean; table?: boolean }) => apiClient.put<OwnerBusiness>('business/orders-paused', change),
  /** Listee Pay: customers can pay online, or only at the counter. */
  onlinePay: (on: boolean) => apiClient.put<OwnerBusiness>('business/online-pay', { on }),
}

function useBusinessMutation<A>(fn: (args: A) => Promise<OwnerBusiness>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: fn,
    onSuccess: (business) => {
      qc.setQueryData(ownerKeys.business, business)
      // Table QR orders bring Dine-in on with them.
      void qc.invalidateQueries({ queryKey: ['owner', 'service-settings'] })
      void qc.invalidateQueries({ queryKey: ['pos-service-settings'] })
    },
  })
}

export const useCloseShop = () =>
  useBusinessMutation(({ hours, note }: { hours: number; note?: string }) => availabilityService.close(hours, note))
export const useReopenShop = () => useBusinessMutation((_: void) => availabilityService.reopen())
export const usePauseOrders = () => useBusinessMutation((paused: boolean) => availabilityService.pauseOrders(paused))
export const useSwitchOrders = () =>
  useBusinessMutation((change: { online?: boolean; table?: boolean }) => availabilityService.switchOrders(change))

export const useOnlinePay = () => useBusinessMutation((on: boolean) => availabilityService.onlinePay(on))

/** Which customer orders the shop takes, in a few words. */
export function takingOrdersText(b: Pick<OwnerBusiness, 'ordersPaused' | 'tableOrdersPaused'>): string {
  if (b.ordersPaused && b.tableOrdersPaused) return 'Menu only · new orders paused'
  if (b.ordersPaused) return 'Table QR orders on · online orders off'
  if (b.tableOrdersPaused) return 'Online orders on · table QR orders off'
  return 'Open · taking orders'
}

/** "18 Oct, 2:30 PM" — how long a closure lasts, as owners and customers read it. */
export function formatClosedUntil(iso: string): string {
  return new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
}
