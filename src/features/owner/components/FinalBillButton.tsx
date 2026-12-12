import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ReceiptText } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { toast } from '@/utils/toast'
import { errorText, finalBill, PAY_MESSAGE_KEY } from '../payMessage'
import type { Order } from '../orderTypes'

/**
 * "Final bill" — the table asked for the bill. Does what the shop chose in
 * Settings → Orders & payment: prints the bill, and sends it on WhatsApp
 * with Pay now (from the shop's WhatsApp balance).
 */
export function FinalBillButton({ order, size = 'sm', className }: { order: Order; size?: 'sm' | 'md'; className?: string }) {
  const qc = useQueryClient()
  const print = usePrintOrder()
  const [busy, setBusy] = useState(false)

  async function run() {
    setBusy(true)
    try {
      const res = await finalBill(order.id)
      if (res.print) await print(res.order, 'bill')
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      if (res.whatsapp) {
        void qc.invalidateQueries({ queryKey: PAY_MESSAGE_KEY })
        void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
        if (res.whatsapp.sent) toast.success(`Final bill #${order.token}${res.print ? ' printed and' : ''} sent on WhatsApp`)
        else toast.error(res.whatsapp.message)
      } else if (res.canSend) {
        toast.success(`Final bill #${order.token}${res.print ? ' printed' : ' ready'} · tap “WhatsApp bill” to send it`)
      } else if (!res.print) {
        toast.info('Printing and WhatsApp are off for the final bill (Settings → Orders & payment).')
      }
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button size={size} variant="outline" className={className} leftIcon={<ReceiptText className="size-4" />} onClick={() => void run()} isLoading={busy}>
      Final bill
    </Button>
  )
}
