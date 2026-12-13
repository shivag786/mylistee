import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, Check, CheckCheck, Clock, MessageCircle } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { canSendBill, errorText, isDue, PAY_MESSAGE_KEY, usePayMessage } from '../payMessage'
import type { Order, OrderWhatsApp } from '../orderTypes'

/**
 * "WhatsApp bill" — sends this order's bill to the customer's WhatsApp: a
 * payment request with Pay now while money is due, the paid bill after.
 * Shows only while the shop has the WhatsApp bill on (Settings → Orders &
 * payment). Each message comes out of the shop's WhatsApp balance.
 */
export function SendPayMessageButton({ order, size = 'sm', className }: { order: Order; size?: 'sm' | 'md'; className?: string }) {
  const { data } = usePayMessage()
  const qc = useQueryClient()
  const [busy, setBusy] = useState(false)
  if (!data || data.mode === 'off' || !canSendBill(order)) return null
  const due = isDue(order)

  async function send() {
    setBusy(true)
    try {
      await apiClient.post(`business/orders/${order.id}/payment-message`)
      toast.success(`${due ? 'Payment request' : 'Bill'} sent on WhatsApp · #${order.token}`)
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      void qc.invalidateQueries({ queryKey: PAY_MESSAGE_KEY })
      void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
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
      className={cn('border-success/40 text-success', className)}
      leftIcon={<MessageCircle className="size-4" />}
      onClick={() => void send()}
      isLoading={busy}
      title={
        due
          ? `Sends the bill with a Pay now (UPI) button to the customer's WhatsApp${data.price ? ` · ₹${data.price} from your WhatsApp balance` : ''}`
          : `Sends the paid bill to the customer's WhatsApp${data.price ? ` · ₹${data.price} from your WhatsApp balance` : ''}`
      }
    >
      WhatsApp bill
    </Button>
  )
}

const STATUS: Record<OrderWhatsApp['status'], { label: string; icon: typeof Check; className: string }> = {
  queued: { label: 'Sending', icon: Clock, className: 'text-text-muted' },
  sent: { label: 'Sent', icon: Check, className: 'text-text-secondary' },
  delivered: { label: 'Delivered', icon: CheckCheck, className: 'text-text-secondary' },
  read: { label: 'Read', icon: CheckCheck, className: 'text-[#34B7F1]' },
  failed: { label: 'Not sent', icon: AlertTriangle, className: 'text-destructive' },
}

/** How far this order's WhatsApp bill got: ✓ sent, ✓✓ delivered, blue ✓✓ read, or why it failed. */
export function WhatsAppStatusChip({ whatsapp, className }: { whatsapp?: OrderWhatsApp | null; className?: string }) {
  if (!whatsapp) return null
  const s = STATUS[whatsapp.status] ?? STATUS.sent
  const Icon = s.icon
  return (
    <span
      className={cn('inline-flex items-center gap-1 rounded-full bg-success-soft px-2 py-0.5 text-small font-semibold', s.className, className)}
      title={whatsapp.error ?? undefined}
    >
      <MessageCircle className="size-3 text-success" aria-hidden />
      {whatsapp.kind === 'payment' ? 'Pay request' : 'Bill'}
      <Icon className="size-3.5" aria-hidden />
      {s.label}
    </span>
  )
}
