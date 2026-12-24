import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import type { Order } from './orderTypes'

/**
 * The final bill: does it print, and does the bill go on WhatsApp?
 * off = never; button = a "WhatsApp bill" button you tap; auto = sent by
 * itself at the final bill. While money is due the customer gets a payment
 * request with Pay now (the shop's UPI); once paid, the paid bill. Each
 * message is paid from the shop's WhatsApp balance.
 */
export type PayMessageMode = 'off' | 'button' | 'auto'

export interface PayMessageSettings {
  mode: PayMessageMode
  /** Print the bill at the final bill. */
  billPrint: boolean
  /** Print a kitchen ticket for dine-in bills (null: not chosen, each device decides). */
  kotDineIn?: boolean | null
  /** Print a kitchen ticket for pickup, takeaway and delivery bills (null: each device decides). */
  kotPickup?: boolean | null
  /** Print the KOT by itself when an order is accepted (off: only when someone taps KOT). */
  kotOnAccept?: boolean
  /** The shop has a UPI ID, so Pay now works. */
  upiReady: boolean
  /** Listee has a bill template approved and switched on. */
  ready: boolean
  paymentReady?: boolean
  receiptReady?: boolean
  /** Shops pay for their own messages from their WhatsApp balance. */
  shopPays?: boolean
  balance?: number
  /** One bill message, ₹. */
  price?: number
  /** Order messages on WhatsApp, paid from the balance (only where the admin allows the category). */
  orderWhatsApp?: {
    available: boolean
    /** New online order and cake steps, to the shop's WhatsApp. */
    alerts: boolean
    /** Every cake step, to the customer. */
    customerUpdates: boolean
    alertsReady: boolean
    customerReady: boolean
  }
}

export const PAY_MESSAGE_KEY = ['owner', 'payment-message'] as const

export function usePayMessage() {
  return useQuery({
    queryKey: PAY_MESSAGE_KEY,
    queryFn: () => apiClient.get<PayMessageSettings>('business/payment-message'),
    staleTime: 60_000,
  })
}

export function useSavePayMessage() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (changes: {
      mode?: PayMessageMode
      billPrint?: boolean
      orderAlerts?: boolean
      customerUpdates?: boolean
      kotDineIn?: boolean
      kotPickup?: boolean
      kotOnAccept?: boolean
    }) => apiClient.put<PayMessageSettings>('business/payment-message', changes),
    onSuccess: (data) => {
      qc.setQueryData(PAY_MESSAGE_KEY, data)
      void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
      toast.success('Saved')
    },
    onError: (err) => toast.error(errorText(err)),
  })
}

/**
 * Does a bill of this order type print a kitchen ticket? The shop's choice
 * for dine-in or for pickup / takeaway / delivery; until the shop chooses,
 * this device's own KOT switch.
 */
export function kotWanted(
  settings: Pick<PayMessageSettings, 'kotDineIn' | 'kotPickup'> | null | undefined,
  serviceType: string | null | undefined,
  deviceKot: boolean,
): boolean {
  const shop = serviceType === 'dine_in' ? settings?.kotDineIn : settings?.kotPickup
  return shop ?? deviceKot
}

export function errorText(err: unknown): string {
  return err instanceof ApiError
    ? err.message
    : err instanceof Error
      ? err.message
      : MESSAGES.errors.generic
}

/** Is there a bill to send on this order, and a number to send it to? */
export function canSendBill(order: Pick<Order, 'status' | 'hasMobile'>): boolean {
  return order.status !== 'cancelled' && !!order.hasMobile
}

/** Still open with money due: the WhatsApp bill carries Pay now. */
export function isDue(order: Pick<Order, 'status' | 'amountDue' | 'total'>): boolean {
  const open = order.status === 'placed' || order.status === 'confirmed'
  return open && (order.amountDue ?? order.total) > 0
}

/** What the final bill did: whether to print, and what happened on WhatsApp. */
export interface FinalBillResult {
  order: Order
  print: boolean
  /** skipped: it could not go (no number, low balance…); message says why. */
  whatsapp: { sent: boolean; skipped?: boolean; message: string } | null
  canSend: boolean
}

/** The final bill box's switches; left out, the shop's settings decide. */
export function finalBill(orderId: string, opts?: { print: boolean; whatsapp: boolean }) {
  return apiClient.post<FinalBillResult>(`business/orders/${orderId}/final-bill`, opts)
}

/** What the final bill would do, before it is sent. */
export interface FinalBillPreview {
  print: boolean
  mode: PayMessageMode
  /** Why the WhatsApp bill can't go now, or null when it can. */
  whatsappBlocked: string | null
  shopPays: boolean
  balance: number
  price: number
}

export function finalBillPreview(orderId: string) {
  return apiClient.get<FinalBillPreview>(`business/orders/${orderId}/final-bill`)
}

/** A coupon this bill's customer holds at this shop. */
export interface BillCoupon {
  code: string
  title: string | null
  /** "₹100 off", "20% off up to ₹100". */
  label: string
  minBill: number | null
  expiresAt: string | null
  /** False: it stays in the list with why it doesn't work. */
  usable: boolean
  reason: string | null
  expired: boolean
  saves: number
}

export interface BillCustomer {
  /** An old customer's name, or null when they are new here. */
  name: string | null
  coupons: BillCoupon[]
  /** The shop's own bill offer, back when a coupon is taken off. */
  billOffer: number
}

/** Who the bill is for: their name and their coupons here (no phone: as saved on the bill). */
export function finalBillCustomer(order: string, phone?: string) {
  return apiClient.post<BillCustomer>('business/final-bill/customer', { order, phone })
}
