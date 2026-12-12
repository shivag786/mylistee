import { useState } from 'react'
import { MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { canAskPayment, errorText, usePayMessage } from '../payMessage'
import type { Order } from '../orderTypes'

/**
 * "WhatsApp bill" — sends the payment message for one unpaid order. Shows
 * only while the shop has the payment message on (Order settings).
 */
export function SendPayMessageButton({ order, size = 'sm' }: { order: Order; size?: 'sm' | 'md' }) {
  const { data } = usePayMessage()
  const [busy, setBusy] = useState(false)
  if (!data || data.mode === 'off' || !canAskPayment(order)) return null

  async function send() {
    setBusy(true)
    try {
      await apiClient.post(`business/orders/${order.id}/payment-message`)
      toast.success(`Payment message sent on WhatsApp · #${order.token}`)
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Button
      size={size}
      variant="outline"
      className="border-success/40 text-success"
      leftIcon={<MessageCircle className="size-4" />}
      onClick={() => void send()}
      isLoading={busy}
      title="Sends the bill amount with a Pay (UPI) button to the customer's WhatsApp"
    >
      WhatsApp bill
    </Button>
  )
}
