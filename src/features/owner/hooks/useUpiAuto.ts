import type { Order } from '../orderTypes'
import { useAccess } from '../staffAccess'
import { useUpiChecks } from './useOrders'

/** This shop lets UPI bills turn paid on completing, so nothing is asked about this one. */
export function useUpiAuto(order: Order): boolean {
  const { can } = useAccess()
  const waits = order.upiState === 'waiting'
  const { data } = useUpiChecks(waits && can('settle_bills'))
  return waits && Boolean(data?.autoPaid)
}
