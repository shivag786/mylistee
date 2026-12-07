import { useQueryClient } from '@tanstack/react-query'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import type { Order } from '@/features/owner/orderTypes'
import { loadPrinter, orderPages, printPages } from '@/features/pos/printing'
import { getBillingSettings, upiPayee } from '@/features/pos/upi'
import { toast } from '@/utils/toast'

/** Prints an order's bill (and KOT, when switched on) on this device's printer. */
export function PrintOrderButton({ order }: { order: Order }) {
  const { data: business } = useOwnerBusiness()
  const qc = useQueryClient()

  async function print() {
    const settings = loadPrinter()
    try {
      // The shop's UPI ID, for the pay-by-UPI QR on an unpaid bill (same cache as the POS).
      const billing = await qc
        .fetchQuery({ queryKey: ['pos-billing'], queryFn: () => getBillingSettings().catch(() => null), staleTime: 60_000 })
        .catch(() => null)
      const name = business?.name ?? 'Bill'
      const upi = billing?.upiQrOnBill ? upiPayee(billing, name) : null
      await printPages(orderPages(order, { name, address: business?.address, phone: business?.phone, upi }, settings, 'both'), settings)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print.')
    }
  }

  return (
    <Button size="sm" variant="ghost" leftIcon={<Printer className="size-4" />} onClick={() => void print()}>
      Print
    </Button>
  )
}
