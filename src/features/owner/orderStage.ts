import { BellRing, ChefHat, CircleCheckBig, CircleX, Clock3, Flame, HandPlatter, Wallet, type LucideIcon } from 'lucide-react'
import type { Order, OrderChannel } from './orderTypes'

export type StageTone = 'new' | 'kitchen' | 'cooking' | 'ready' | 'serving' | 'paid' | 'cancelled'

export interface Stage {
  label: string
  tone: StageTone
  icon: LucideIcon
}

/**
 * Where an order stands, as one word a busy floor reads at a glance:
 * New → In kitchen → Cooking → Ready → Paid. Kitchen stages win while the
 * food is still being made, even on a bill paid up front.
 */
export function orderStage(order: Order): Stage {
  if (order.status === 'cancelled') return { label: 'Cancelled', tone: 'cancelled', icon: CircleX }
  if (order.status === 'placed') return { label: 'New · accept', tone: 'new', icon: BellRing }
  // Paid and closed: a table bill closes its ticket on payment, and a paid
  // walk-in still cooking hours later is history, not a live order.
  if (order.status === 'completed' && (order.kitchenStatus === 'ready' || !order.kitchenStatus || paidLongAgo(order)))
    return { label: 'Paid', tone: 'paid', icon: CircleCheckBig }
  if (order.kitchenStatus === 'queued') return { label: 'In kitchen', tone: 'kitchen', icon: ChefHat }
  if (order.kitchenStatus === 'preparing') return { label: 'Cooking', tone: 'cooking', icon: Flame }
  if (order.status === 'paid' || order.status === 'completed') return { label: 'Paid', tone: 'paid', icon: CircleCheckBig }
  if (order.kitchenStatus === 'ready') return { label: 'Ready', tone: 'ready', icon: HandPlatter }
  return { label: 'Serving', tone: 'serving', icon: Clock3 }
}

/** Paid more than 12 hours ago (the kitchen screen's own limit). */
function paidLongAgo(order: Order, now = Date.now()): boolean {
  const at = order.paidAt ?? order.completedAt
  return Boolean(at) && now - new Date(at!).getTime() > 12 * 3_600_000
}

/** Still to pay: an accepted bill nobody has settled. */
export function isUnpaid(order: Order): boolean {
  return (order.status === 'placed' || order.status === 'confirmed') && !order.paidOnline && !((order.upiPaid ?? 0) > 0 && (order.amountDue ?? 1) <= 0)
}

/** What an open bill says about its money. */
export function unpaidLabel(order: Order): string {
  if (order.upiState === 'waiting') return 'UPI, not confirmed'
  if ((order.upiPaid ?? 0) > 0) return (order.amountDue ?? 0) > 0 ? 'Part paid by UPI' : 'Paid by UPI'
  return order.upiState === 'missing' ? 'UPI not received' : 'Unpaid'
}

export const UNPAID_STAGE: Stage = { label: 'Unpaid', tone: 'serving', icon: Wallet }

export const STAGE_CLASS: Record<StageTone, string> = {
  new: 'bg-warning text-warning-foreground animate-pulse',
  kitchen: 'bg-info-soft text-info ring-1 ring-info/30',
  cooking: 'bg-[#FFE7D1] text-[#B3470B] ring-1 ring-[#F5A35C]/50',
  ready: 'bg-success text-white',
  serving: 'bg-surface-muted text-text-secondary ring-1 ring-border',
  paid: 'bg-success-soft text-success ring-1 ring-success/30',
  cancelled: 'bg-destructive-soft text-destructive',
}

const IST = 'Asia/Kolkata'

/** "11:42 am", always in Indian time whatever the computer's zone. */
export function timeIST(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: IST })
}

/** "22 Dec", in Indian time. */
export function dayIST(iso: string | null | undefined): string {
  if (!iso) return ''
  const d = new Date(iso)
  if (Number.isNaN(d.getTime())) return ''
  return d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short', timeZone: IST })
}

/** "8 min", "1 h 5 min" since the order came in. */
export function since(iso: string | null | undefined, now = Date.now()): string {
  if (!iso) return ''
  const mins = Math.max(0, Math.round((now - new Date(iso).getTime()) / 60_000))
  if (mins < 1) return 'just now'
  if (mins < 60) return `${mins} min`
  const h = Math.floor(mins / 60)
  if (h >= 24) return `${Math.floor(h / 24)} d`
  return mins % 60 && h < 3 ? `${h} h ${mins % 60} min` : `${h} h`
}

/** YYYY-MM-DD of a moment in Indian time (for the API's from/to). */
export function istDate(d: Date): string {
  return new Intl.DateTimeFormat('en-CA', { timeZone: IST, year: 'numeric', month: '2-digit', day: '2-digit' }).format(d)
}

/** The tag on a card that says where the order came from. */
export const CHANNEL_META: Record<OrderChannel, { label: string; className: string }> = {
  counter: { label: 'Counter', className: 'bg-surface-muted text-text-secondary ring-1 ring-border' },
  waiter: { label: 'Waiter', className: 'bg-info-soft text-info ring-1 ring-info/30' },
  table_qr: { label: 'Table QR', className: 'bg-violet-100 text-violet-800 ring-1 ring-violet-300' },
  app: { label: 'App', className: 'bg-teal-100 text-teal-800 ring-1 ring-teal-300' },
}

export type PickupLane = 'new' | 'making' | 'ready'

/**
 * The pickup board's column: New (to accept) → Making → Ready (to hand over).
 * Null for an order that has left the board (handed over or cancelled).
 */
export function pickupLane(order: Order): PickupLane | null {
  if (order.status === 'cancelled' || order.status === 'completed') return null
  if (order.status === 'placed') return 'new'
  if (order.kitchenStatus === 'ready') return 'ready'
  if (order.kitchenStatus === 'queued' || order.kitchenStatus === 'preparing') return 'making'
  // No kitchen step (a shop without a kitchen): paid is ready to hand over.
  return order.status === 'paid' ? 'ready' : 'making'
}

/** The number to call about an order; null when nobody gave one. */
export function orderPhone(order: Pick<Order, 'customerPhone' | 'deliveryPhone'>): string | null {
  return order.customerPhone || order.deliveryPhone || null
}

/** "9876543210" → "••3210": enough to match the customer, short on a phone. */
export function lastDigits(phone?: string | null): string | null {
  const digits = (phone ?? '').replace(/\D/g, '')
  return digits.length >= 4 ? `••${digits.slice(-4)}` : null
}

/** A dial link; a plain 10-digit number is an Indian one. */
export function telHref(phone: string): string {
  const number = phone.replace(/[^\d+]/g, '')
  return `tel:${/^\d{10}$/.test(number) ? '+91' : ''}${number}`
}
