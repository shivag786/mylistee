import { useQuery } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { loadRazorpay, waitForPageInteractive, type RazorpayHandlerResponse } from '@/features/payments/razorpay'

/**
 * The shop's WhatsApp balance: recharge packs (Listee's Razorpay), what one
 * message costs, a test message to the owner's own mobile, and every message
 * the shop paid for with how far it got.
 */
export interface WhatsAppPack {
  id: string
  name: string
  /** balance = ₹ for the WhatsApp balance; utility = message credits (one bill or next-visit message each). */
  kind: 'balance' | 'utility'
  /** Utility credits the pack gives (kind utility). */
  credits: number | null
  /** ₹ per credit (kind utility). */
  perMessage: number | null
  /** What the shop pays, ₹. */
  price: number
  /** What lands in its WhatsApp balance, ₹. */
  credit: number
  bonus: number
  tag: string | null
  billMessages: number | null
  offerMessages: number | null
  isActive?: boolean
  position?: number
}

export interface WalletEntry {
  amount: number
  balanceAfter: number
  kind: 'recharge' | 'charge' | 'refund' | 'credit' | 'adjust'
  /** inr = ₹ balance; credit = utility credits. */
  unit?: 'inr' | 'credit'
  label: string
  note: string | null
  at: string | null
}

export interface WhatsAppWallet {
  active: boolean
  shopPays: boolean
  balance: number
  /** Utility message credits: each bill / next-visit message takes one before the ₹ balance. */
  credits: number
  prices: { utility: number; marketing: number }
  messagesLeft: { utility: number; marketing: number }
  packs: WhatsAppPack[]
  paymentsLive: boolean
  testPhone: string | null
  bill: { mode: 'off' | 'button' | 'auto'; billPrint: boolean; upiReady: boolean; ready: boolean }
  month: { sent: number; delivered: number; read: number; failed: number; spent: number; creditsUsed?: number }
  entries: WalletEntry[]
}

export interface WaMessage {
  id: string
  phone: string
  name: string | null
  purpose: string
  label: string
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed'
  error: string | null
  charge: number
  credits?: number
  orderToken: string | null
  at: string | null
}

export interface RechargeSession {
  paymentId: string
  keyId: string
  orderId: string
  amount: number
  amountDisplay: number
  credit: number
  pack: string
  shop: string
  status: string
  currency: string
  name: string
  description: string
  themeColor: string | null
  logo: string | null
  prefill: { name?: string; email?: string; contact?: string }
  notes: Record<string, string>
  payUrl: string
  balance?: number | null
}

export const WALLET_KEY = ['owner', 'whatsapp-wallet'] as const

export function useWhatsAppWallet() {
  return useQuery({ queryKey: WALLET_KEY, queryFn: () => apiClient.get<WhatsAppWallet>('business/whatsapp/wallet') })
}

export function useWhatsAppMessages(status: '' | 'sent' | 'failed', page: number) {
  return useQuery({
    queryKey: ['owner', 'whatsapp-messages', status, page],
    queryFn: () => apiClient.getPage<WaMessage>(`business/whatsapp/messages?page=${page}${status ? `&status=${status}` : ''}`),
    placeholderData: (prev) => prev,
  })
}

/** ₹ with up to two decimals, no trailing zeros: 0.25, 1.5, 100. */
export function rupees(n: number): string {
  return `₹${Number.isInteger(n) ? n.toLocaleString("en-IN") : n.toLocaleString("en-IN", { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
}

/**
 * Open Razorpay Checkout for a recharge session. Resolves with the signed
 * response, or null when the person closed it.
 */
export async function payWithRazorpay(session: RechargeSession): Promise<RazorpayHandlerResponse | null> {
  const Razorpay = await loadRazorpay()
  await waitForPageInteractive()
  return new Promise<RazorpayHandlerResponse | null>((resolve, reject) => {
    let done = false
    const checkout = new Razorpay({
      key: session.keyId,
      amount: session.amount,
      currency: session.currency,
      name: session.name,
      description: session.description,
      image: session.logo ?? undefined,
      order_id: session.orderId,
      prefill: session.prefill,
      notes: session.notes,
      theme: { color: session.themeColor ?? undefined },
      handler: (r) => {
        done = true
        resolve(r)
      },
      modal: {
        confirm_close: true,
        ondismiss: () => {
          if (!done) resolve(null)
        },
      },
    })
    checkout.on('payment.failed', (f) => {
      done = true
      reject(new Error(f.error?.description ?? 'The payment could not be completed.'))
    })
    checkout.open()
  })
}

export function verifyBody(r: RazorpayHandlerResponse) {
  return { razorpayOrderId: r.razorpay_order_id, razorpayPaymentId: r.razorpay_payment_id, razorpaySignature: r.razorpay_signature }
}
