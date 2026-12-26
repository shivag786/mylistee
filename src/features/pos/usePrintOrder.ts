import { useQueryClient } from '@tanstack/react-query'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import type { Order } from '@/features/owner/orderTypes'
import { kotWanted, PAY_MESSAGE_KEY, usePayMessage, type PayMessageSettings } from '@/features/owner/payMessage'
import { apiClient } from '@/services/apiClient'
import { loadPrinter, orderPages, printPages, type PrintWhat } from '@/features/pos/printing'
import { getBillingSettings, upiPayee } from '@/features/pos/upi'
import { offerStraightPrint, usePrinterSettings } from './printerStore'
import { toast } from '@/utils/toast'

/**
 * Print an order on this device's printer: the bill, the KOT, or both. "both"
 * adds the KOT only when the shop wants one for this order type (Settings →
 * Order & KOT), else when this device's KOT switch is on. False: it did not
 * print (the reason is shown).
 */
export function usePrintOrder() {
  const { data: business } = useOwnerBusiness()
  const qc = useQueryClient()

  return async function print(order: Order, what: PrintWhat = 'both'): Promise<boolean> {
    const device = loadPrinter()
    try {
      // The shop's UPI ID, for the pay-by-UPI QR on an unpaid bill (same cache as the POS).
      const [billing, shop] = await Promise.all([
        qc
          .fetchQuery({ queryKey: ['pos-billing'], queryFn: () => getBillingSettings().catch(() => null), staleTime: 60_000 })
          .catch(() => null),
        what === 'both'
          ? qc
              .fetchQuery({
                queryKey: PAY_MESSAGE_KEY,
                queryFn: () => apiClient.get<PayMessageSettings>('business/payment-message'),
                staleTime: 60_000,
              })
              .catch(() => null)
          : Promise.resolve(null),
      ])
      const settings = { ...device, kot: kotWanted(shop, order.serviceType, device.kot) }
      const name = business?.name ?? 'Bill'
      const upi = billing?.upiQrOnBill ? upiPayee(billing, name) : null
      await printPages(orderPages(order, { name, address: business?.address, phone: business?.phone, upi }, settings, what), settings)
      if (settings.mode === 'browser') offerStraightPrint()
      return true
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print.')
      return false
    }
  }
}

/** Does this order's type print a kitchen ticket here? (Shop setting, else this device's switch.) */
export function useKotFor(): (order: Pick<Order, 'serviceType'>) => boolean {
  const { data } = usePayMessage()
  const device = usePrinterSettings()
  return (order) => kotWanted(data, order.serviceType, device.kot)
}

/**
 * Print the KOT by itself when this order is accepted? Only when the shop
 * switched it on (Settings → Order & KOT → "KOT on accept") and this order
 * type prints a KOT; otherwise the KOT goes when someone taps "KOT".
 */
export function useKotOnAccept(): (order: Pick<Order, 'serviceType'>) => boolean {
  const { data } = usePayMessage()
  const kotFor = useKotFor()
  return (order) => Boolean(data?.kotOnAccept) && kotFor(order)
}
