/** Custom cakes — shapes shared by the customer builder, my cake orders and the shop panel. */

export interface CakeItem {
  name: string
  price: number
  on: boolean
}

export interface CakeStyle extends CakeItem {
  /** Price is per kg (fondant) or once (photo print). */
  perKg: boolean
  /** Takes the shop's longer lead time (full fondant…). */
  slow: boolean
}

export interface CakeSettings {
  enabled: boolean
  flavours: CakeItem[]
  weights: number[]
  eggless: boolean
  egglessExtra: number
  styles: CakeStyle[]
  shapes: CakeItem[]
  extras: CakeItem[]
  leadHours: number
  slowLeadHours: number
  maxPerDay: number
  maxDaysAhead: number
  closedDates: string[]
  slots: string[]
  midnightSlot: string
  cancelHours: number
  advanceMode: 'none' | 'half' | 'full'
  /** listee: the advance is paid online through Listee Pay; shop: the shop takes it itself. */
  advanceVia?: 'listee' | 'shop'
  /** Admin's Listee Pay fee on cake payments. */
  listeePay?: { payer: 'shop' | 'customer'; percent: number; gstPercent: number }
  pickup: boolean
  delivery: boolean
  deliveryFee: number
  midnight: boolean
  midnightFee: number
  priceMode: 'auto' | 'quote'
  messageMax: number
  note: string | null
  /** Shop side only: can customers pay the advance online. */
  onlineAdvance?: boolean
}

export type CakeOccasion =
  'birthday' | 'kids' | 'anniversary' | 'wedding' | 'festival' | 'office' | 'other'
export type CakeForWhom = 'girl' | 'boy' | 'woman' | 'man' | 'couple' | 'family' | 'anyone'

export interface CakeDesign {
  id: string
  name: string
  imageUrl: string | null
  thumbUrl: string | null
  occasions: CakeOccasion[]
  forWhom: CakeForWhom[]
  extra: number
  minWeight: number
  style?: string | null
  shape?: string | null
  fromPrice: number
  /** Shop side only. */
  active?: boolean
}

export interface CakeDay {
  date: string
  state: 'open' | 'full' | 'closed'
  booked?: number
  max?: number
}

export interface CakePage {
  business: { slug: string; name: string; phone: string | null; logoUrl: string | null }
  open: boolean
  settings: CakeSettings | null
  designs: CakeDesign[]
  days: CakeDay[]
  onlineAdvance: boolean
  /** Design orders are priced from the shop's list and paid at once. */
  payNow?: boolean
}

export type CakeStatus =
  | 'requested'
  | 'accepted'
  | 'confirmed'
  | 'making'
  | 'ready'
  | 'completed'
  | 'declined'
  | 'cancelled'
export type CakeFulfilment = 'pickup' | 'delivery' | 'midnight'

export interface CakeOrder {
  id: string
  code: string
  number: number
  status: CakeStatus
  /** design: the six steps · quick: just a photo and/or a note */
  kind: 'design' | 'quick'
  /** "1.5 kg Chocolate cake, eggless" or "Cake from your photo, for 10 people" */
  summary: string
  name: string
  phone?: string
  occasion?: CakeOccasion
  forWhom?: CakeForWhom
  age?: number
  design?: { id?: string; name: string; imageUrl?: string; thumbUrl?: string }
  /** Missing on a quick order until the shop fills it in. */
  flavour?: string
  weight?: number
  people?: number
  serves?: string
  eggless: boolean
  style?: string
  shape?: string
  extras: { name: string; price: number; qty: number }[]
  message?: string
  printPhotoUrl?: string
  photos: { url: string; thumbUrl: string }[]
  note?: string
  fulfilment: CakeFulfilment
  address?: string
  date: string
  slot: string
  slotLabel: string
  when: string
  dueAt: string
  breakdown: { label: string; amount: number }[]
  estimate: number
  price?: number
  total: number
  deliveryFee: number
  priceChanged: boolean
  needsQuote: boolean
  advanceAmount: number
  advanceStatus: 'none' | 'due' | 'paid' | 'refunded' | 'kept' | 'return'
  advanceMethod?: string
  balance: number
  balanceMethod?: string
  balancePaid?: boolean
  balancePaidAt?: string
  reason?: string
  finishedPhotoUrl?: string
  finishedThumbUrl?: string
  reaction?: 'approved' | 'change'
  changeNote?: string
  source: string
  createdAt?: string
  acceptedAt?: string
  confirmedAt?: string
  readyAt?: string
  completedAt?: string
  freeCancelUntil: string
  canCancel: boolean
  payOnline?: boolean
  /** The balance can be paid online now (before pickup / delivery). */
  payBalanceOnline?: boolean
  /** Listee Pay: how the advance is taken and the fee on it. */
  pay?: CakePay
  /** The customer changed the order (it went back to the shop). */
  editedAt?: string
  /** Customer side: the order can still be changed (before the advance is paid). */
  canEdit?: boolean
  upiId?: string
  business?: {
    slug: string
    name: string
    phone: string | null
    logoUrl: string | null
    address: string | null
  }
}

/** An online cake payment: the fee, its GST, what the customer pays and what the shop gets. */
export interface CakeFeeSplit {
  amount: number
  fee: number
  gst: number
  feeTotal: number
  customerPays: number
  shopGets: number
  payer: 'shop' | 'customer'
  percent: number
  gstPercent: number
}

export interface CakePay {
  via: 'listee' | 'shop'
  online: boolean
  feePayer: 'shop' | 'customer'
  feePercent: number
  gstPercent: number
  advance: CakeFeeSplit | null
  balance: CakeFeeSplit | null
  paidOnline: number
  feePaid: number
}

export interface CakeOrderList {
  items: CakeOrder[]
  counts: { requests: number; today: number; tomorrow: number; week: number; unpaid: number }
  days: CakeDay[]
  enabled: boolean
}

export interface RazorpaySession {
  keyId: string
  orderId: string
  amount: number
  currency: string
  name: string
  description: string
  logo?: string | null
  themeColor?: string | null
  prefill?: { name?: string; contact?: string; email?: string }
}

export const CAKE_OCCASIONS: { value: CakeOccasion; label: string; emoji: string }[] = [
  { value: 'birthday', label: 'Birthday', emoji: '🎂' },
  { value: 'kids', label: 'Kids party', emoji: '🧸' },
  { value: 'anniversary', label: 'Anniversary', emoji: '💞' },
  { value: 'wedding', label: 'Wedding', emoji: '💍' },
  { value: 'festival', label: 'Festival', emoji: '🪔' },
  { value: 'office', label: 'Office', emoji: '💼' },
  { value: 'other', label: 'Just because', emoji: '✨' },
]

export const CAKE_FOR_WHOM: { value: CakeForWhom; label: string }[] = [
  { value: 'girl', label: 'Girl' },
  { value: 'boy', label: 'Boy' },
  { value: 'woman', label: 'Her' },
  { value: 'man', label: 'Him' },
  { value: 'couple', label: 'Couple' },
  { value: 'family', label: 'Family' },
  { value: 'anyone', label: 'Anyone' },
]

export const CAKE_STATUS: Record<CakeStatus, { label: string; tone: string }> = {
  requested: { label: 'New request', tone: 'bg-amber-100 text-amber-900' },
  accepted: { label: 'Waiting for advance', tone: 'bg-sky-100 text-sky-900' },
  confirmed: { label: 'Booked', tone: 'bg-teal-100 text-teal-900' },
  making: { label: 'Booked', tone: 'bg-violet-100 text-violet-900' },
  ready: { label: 'Ready', tone: 'bg-emerald-100 text-emerald-900' },
  completed: { label: 'Handed over', tone: 'bg-gray-100 text-gray-700' },
  declined: { label: 'Declined', tone: 'bg-red-100 text-red-800' },
  cancelled: { label: 'Cancelled', tone: 'bg-red-100 text-red-800' },
}
