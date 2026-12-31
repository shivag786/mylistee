/** Order types (Phase 7.5). */
import type { Payout } from '@/features/payouts/payoutService'
import type { ServiceType } from '@/features/orders/serviceTypes'

export type OrderStatusKey =
  /** Paid online and waiting for the money. The shop never sees these. */
  | 'awaiting_payment'
  | 'placed'
  | 'confirmed'
  | 'paid'
  | 'completed'
  | 'cancelled'

/** cod = cash, credit = put on the customer's khata (udhaar). */
export type PaymentMethodKey = 'cod' | 'online' | 'upi' | 'card' | 'credit'

/** waiting: the shop has to check its bank · received · missing: it was not there. */
export type UpiState = 'waiting' | 'received' | 'missing'

/** One part of a bill paid in parts. */
export interface PaymentPart {
  method: PaymentMethodKey
  label?: string
  amount: number
}

export interface OrderItemLine {
  /** The line's id, for changing it (shop side). */
  id?: number
  name: string
  itemType: 'product' | 'combo'
  unitPrice: number
  quantity: number
  lineTotal: number
  /** Add-ons picked with it; the size is already in `name`. */
  addons?: string[]
  /** GST rate on this line (%), when the shop bills GST. */
  taxRate?: number | null
  /** The kitchen's note on this dish ("less spicy", "Jain"). */
  note?: string | null
  /** Which KOT of the bill took it to the kitchen (1, 2…), and when. */
  kotNo?: number
  addedAt?: string | null
}

/** Food taken off after the kitchen had it: struck out, not in the total. */
export interface CancelledLine {
  name: string
  addons?: string[]
  unitPrice: number
  quantity: number
  kotNo: number
  reason: string | null
  by: string | null
  at: string
  /** Cancel KOT: still to be asked, or already answered. Not set: not asked. */
  kot?: 'ask' | 'printed' | 'skipped' | null
}

/** The GST part of a bill. */
export interface OrderTax {
  mode: 'exclusive' | 'inclusive'
  taxable: number
  cgst: number
  sgst: number
  total: number
  serviceCharge: number
  serviceChargePercent: number
  roundOff: number
  /** Per GST rate: taxable value and tax, for the summary on the invoice. */
  rates?: { rate: number; taxable: number; tax: number }[]
}

/** Who issued the bill (single-order view only). */
export interface OrderSeller {
  name: string
  legalName: string
  gstin: string | null
  fssai: string | null
  address: string | null
  phone: string | null
  placeOfSupply: string | null
  sac: string
  footer: string | null
  isTaxInvoice: boolean
}

/** Counter (owner / cashier at the POS), a waiter, a table's QR, or the customer's app. */
export type OrderChannel = 'counter' | 'waiter' | 'table_qr' | 'app'

export interface Order {
  id: string
  token: string
  /** The order's number of the day at the shop (1, 2, 3...). */
  serial?: number | null
  status: OrderStatusKey
  serviceType: ServiceType
  serviceLabel: string
  /** How the order was paid (set when marked paid), else null. */
  paymentMethod: PaymentMethodKey | null
  paymentLabel: string | null
  /** A bill paid in parts (cash + UPI...), biggest first. */
  paymentSplit?: PaymentPart[] | null
  /** The table with this bill's letter: "T5-A". */
  tableLabel: string | null
  /** The table alone ("T5"), to match against the shop's tables. */
  tableBase?: string | null
  /** This bill's letter on its table (A, B…). */
  tableBill?: string | null
  serviceAddress: string | null
  /** Home delivery: the number to call, and the map pin when one was set. */
  deliveryPhone?: string | null
  /** The number to call about this order: the one given with it, else the customer's account. Absent on an older API. */
  customerPhone?: string | null
  /** A mobile to send the bill to on WhatsApp (customer's account or the counter mobile). */
  hasMobile?: boolean
  /** The latest bill sent on WhatsApp and how far it got. */
  whatsapp?: OrderWhatsApp | null
  deliveryLocation?: { lat: number; lng: number } | null
  subtotal: number
  coinsUsed: number
  coinDiscount: number
  /** The shop's automatic bill discount. */
  billDiscount?: number
  couponDiscount?: number
  couponCode?: string | null
  deliveryFee: number
  /** Discount given at the counter. */
  manualDiscount?: number
  manualDiscountPercent?: number | null
  discountReason?: string | null
  tax?: OrderTax | null
  /** Set once the bill is paid, on a shop with GST billing. */
  invoiceNo?: string | null
  seller?: OrderSeller
  total: number
  /** Shop-only: Listee's platform fee, the gateway's share, and what the shop keeps. */
  platformFee?: number
  gatewayFee?: number
  vendorEarning?: number | null
  /** Shop-only: Listee Pay money sent to the shop's bank, and where it is now. */
  payout?: Payout | null
  /** What the customer picked at checkout. Null on orders from before online payment. */
  paymentChoice?: PaymentMethodKey | null
  /** The part of `total` taken online. */
  onlineAmount?: number
  /** Charged on top of the online share -- never part of `total`. */
  convenienceFee?: number
  paidOnline?: boolean
  /** What the shop still collects in person. */
  amountDue?: number
  /** Paying the shop's own UPI: the shop checks its bank and says so. */
  upiState?: UpiState | null
  /** What was asked for now, and what the shop received so far. */
  upiAmount?: number
  upiPaid?: number
  upiAskedAt?: string | null
  /** Customer side: this bill can be paid by UPI now. */
  canPayUpi?: boolean
  coinsEarned: number
  note: string | null
  items: OrderItemLine[]
  itemCount?: number
  businessName?: string
  businessSlug?: string
  /** Whether the customer has already reviewed this shop (drives the review nudge). */
  reviewed?: boolean
  customerName?: string
  /** Shop side: who took the order (the waiter / cashier). */
  createdBy?: string | null
  cancelReason?: string | null
  /** A bill merged into another: that bill's token. */
  mergedInto?: string | null
  source?: 'app' | 'counter'
  /** Where it came from, for the tag on the shop's card (shop side only). */
  channel?: OrderChannel
  kitchenStatus?: 'queued' | 'preparing' | 'ready' | null
  readyAt?: string | null
  /** Items added after the kitchen had the order (by the shop or the customer). */
  kitchenChanges?: { name: string; addons?: string[]; note?: string | null; quantity: number }[]
  kitchenUpdatedAt?: string | null
  /** The shop's label for this party at the table ("Seat 2"). */
  tableTag?: string | null
  /** Other tables this party also sits at, joined to this bill ("T4"). */
  joinedTables?: string[]
  /** KOTs sent for this bill so far. */
  kotCount?: number
  cancelledItems?: CancelledLine[]
  billPrintedAt?: string | null
  /** The timer: minutes promised on accepting, and when it runs out. */
  prepMinutes?: number | null
  readyBy?: string | null
  /** The later pickup time the customer asked for (null = as soon as possible). */
  pickupAt?: string | null
  /** Customer side: whether the shop shows the live countdown. */
  showCountdown?: boolean
  placedAt: string | null
  confirmedAt: string | null
  paidAt: string | null
  completedAt: string | null
  createdAt: string | null
}

/** POS changes to an order still in play. */
export interface OrderEditInput {
  /** Table uuid, or null to clear. */
  table?: string | null
  /** Order line id -> new quantity (0 removes). */
  quantities?: Record<string, number>
  /** Food taken off: ask on the bill whether to print a cancel KOT. */
  askCancelKot?: boolean
  add?: { type: 'product' | 'combo'; id: string; quantity: number; variant?: string; addons?: string[]; note?: string }[]
  /** The customer typed at the counter; '' clears. */
  customerName?: string
  customerPhone?: string
  /** One of the customer's own coupons; '' takes it off. Replaces the shop's discount. */
  couponCode?: string
  /** The shop's own discount on the bill; value 0 removes it. */
  discount?: { type: 'percent' | 'amount'; value: number; reason?: string }
}

/** How a bill is settled: one way (`paid`), or in parts (`payments`). */
export interface PaymentInput {
  paid?: PaymentMethodKey
  payments?: { method: PaymentMethodKey; amount: number }[]
  /** For khata: whose khata, when the order has no mobile yet. */
  customerPhone?: string
  customerName?: string
}

export const ORDER_STATUS_TONE: Record<OrderStatusKey, 'info' | 'warning' | 'success' | 'neutral' | 'danger'> = {
  awaiting_payment: 'neutral',
  placed: 'warning',
  confirmed: 'info',
  paid: 'success',
  completed: 'neutral',
  cancelled: 'danger',
}

/** A bill sent on WhatsApp: sent → delivered → read, or failed with why. */
export interface OrderWhatsApp {
  kind: 'payment' | 'receipt'
  status: 'queued' | 'sent' | 'delivered' | 'read' | 'failed'
  error: string | null
  at: string | null
}

/** Cancelled food on this bill whose KOT question is not answered yet. */
export const cancelKotWaiting = (order: Order) =>
  (order.cancelledItems ?? []).filter((c) => c.kot === 'ask')
