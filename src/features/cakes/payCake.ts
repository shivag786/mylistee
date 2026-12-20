import { cakeService } from './cakeService'
import type { CakeOrder } from './cakeTypes'
import { loadRazorpay } from '@/features/payments/razorpay'

/**
 * Pay a cake order online: opens Razorpay Checkout and verifies the payment.
 * Rejects with Error('dismissed') when the customer closes the window.
 */
export async function payCakeOnline(
  id: string,
  part: 'advance' | 'balance' = 'advance',
): Promise<CakeOrder> {
  const { checkout } = await cakeService.pay(id, part)
  const Razorpay = await loadRazorpay()
  const r = await new Promise<{
    razorpay_order_id: string
    razorpay_payment_id: string
    razorpay_signature: string
  }>((resolve, reject) => {
    const rz = new Razorpay({
      key: checkout.keyId,
      amount: checkout.amount,
      currency: checkout.currency,
      name: checkout.name,
      description: checkout.description,
      image: checkout.logo ?? undefined,
      order_id: checkout.orderId,
      prefill: checkout.prefill,
      theme: { color: checkout.themeColor ?? undefined },
      handler: resolve,
      modal: { confirm_close: true, ondismiss: () => reject(new Error('dismissed')) },
    })
    rz.open()
  })
  return cakeService.verify(id, {
    razorpayOrderId: r.razorpay_order_id,
    razorpayPaymentId: r.razorpay_payment_id,
    razorpaySignature: r.razorpay_signature,
  })
}
