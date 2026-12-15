import { useQueryClient } from '@tanstack/react-query'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import type { Order } from '@/features/owner/orderTypes'
import { loadPrinter, orderPages, printPages } from '@/features/pos/printing'
import { getBillingSettings, upiPayee } from '@/features/pos/upi'
import { toast } from '@/utils/toast'

/** Print an order on this device's printer: the bill, the KOT, or both (KOT only when switched on). */
export function usePrintOrder() {
  const { data: business } = useOwnerBusiness()
  const qc = useQueryClient()

  return async function print(order: Order, what: 'bill' | 'kot' | 'both' | 'kot-added' = 'both') {
    const settings = loadPrinter()
    try {
      // The shop's UPI ID, for the pay-by-UPI QR on an unpaid bill (same cache as the POS).
      const billing = await qc
        .fetchQuery({ queryKey: ['pos-billing'], queryFn: () => getBillingSettings().catch(() => null), staleTime: 60_000 })
        .catch(() => null)
      const name = business?.name ?? 'Bill'
      const upi = billing?.upiQrOnBill ? upiPayee(billing, name) : null
      await printPages(orderPages(order, { name, address: business?.address, phone: business?.phone, upi }, settings, what), settings)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print.')
    }
  }
}
