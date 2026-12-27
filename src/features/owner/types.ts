import type { BusinessStatus } from '@/constants/statuses'
import type { GameBox } from '@/features/games/types'

export interface Category {
  id: string
  name: string
  slug: string
  icon: string | null
}

export interface GalleryImage {
  id: string
  url: string | null
  sortOrder: number
}

export interface BusinessQr {
  id: string
  type: string
  url: string
  downloadCount: number
  scanCount: number
}

/** Full business profile owned by the signed-in business owner. */
export interface OwnerBusiness {
  id: string
  name: string
  slug: string
  ownerName: string | null
  description: string | null
  category: Category | null
  logoUrl: string | null
  coverUrl: string | null
  address: string | null
  /** Filled from the owner's own position, so every business in one city
   *  spells it the same way. */
  city: string | null
  latitude: number | null
  longitude: number | null
  openingTime: string | null
  closingTime: string | null
  isOpen: boolean
  /** Owner closed the shop until this time (ISO); null = not closed. */
  closedUntil?: string | null
  closedNote?: string | null
  /** Online orders (without a table QR) are off. */
  ordersPaused?: boolean
  /** Orders from a scanned table QR are off. */
  tableOrdersPaused?: boolean
  /** The shop's plan lets customers order at all. */
  orderingInPlan?: boolean
  /** Listee Pay: the owner's switch, and what still stops it. */
  listeePay?: { on: boolean; blocker: ListeePayBlocker | null }
  /** Premium store mode — the shop's QR/link shows only this shop. */
  storeMode?: boolean
  /** Customers can pay this shop online right now (Listee Pay on, nothing missing). */
  onlinePayAvailable?: boolean
  /** Custom cakes: allowed for this shop's category; owner has cake orders on. */
  customCakes?: { available: boolean; enabled: boolean }
  /** Menu pages this shop already works with (paths); they stay in its menu. */
  menuInUse?: string[]
  phone: string | null
  email: string | null
  website: string | null
  facebook: string | null
  instagram: string | null
  whatsapp: string | null
  gst: string | null
  status: BusinessStatus
  verified: boolean
  featured: boolean
  averageRating: number
  totalReviews: number
  gallery: GalleryImage[]
  qr: BusinessQr | null
  createdAt: string | null
}

/** Not in the plan, no payment gateway, or the shop's bank account is not ready. */
export type ListeePayBlocker = 'plan' | 'gateway' | 'bank'

export interface DashboardMetrics {
  todayVisitors: number
  todaySpins: number
  todayRewards: number
  todayRedemptions: number
  totalCustomers: number
  repeatCustomers: number
  totalVisits: number
  totalSpins: number
  totalRewards: number
}

export interface OnboardingItem {
  key: string
  label: string
  done: boolean
}

export type ShopSetupStep = 'gst' | 'menu' | 'timings' | 'qr'

export interface DashboardPlan {
  key: string
  name: string
  maxActiveOffers: number | null
}

export type DailyIdeaKey = 'qr' | 'bill' | 'combo' | 'spin' | 'whatsapp'

/** One simple step a day to sell more, with the shop's own numbers. */
export interface DailyIdea {
  /** Steps not taken yet, today's first. */
  ideas: DailyIdeaKey[]
  /** First dashboard visit of the day for this person. */
  showPopup: boolean
  windowDays: number
  visits: number
  customerOrders: number
  lapsedCustomers: number
  orderingOpen: boolean
}

export interface DashboardData {
  business: OwnerBusiness
  metrics: DashboardMetrics
  onboarding: OnboardingItem[]
  /** What the shop has set up; the printer is this device's own. */
  setup?: Record<ShopSetupStep, boolean>
  plan: DashboardPlan
  /** Missing for staff without sales access, and on an older API. */
  dailyIdea?: DailyIdea
  /** The shop's games, the wheel first. Missing where the shop has none. */
  games?: GameBox[]
}

/** Subscription plan (Milestone 13). Limits: null = unlimited. */
export interface Plan {
  id: string
  key: string
  name: string
  description: string | null
  price: number
  currency: string
  interval: string
  /** Days one purchase lasts (null = by the interval); on the free plan, the free period. */
  durationDays?: number | null
  /** Or months one purchase lasts (only one of days / months is set). */
  durationMonths?: number | null
  /** Every module with whether this plan includes it, and for how many days. */
  modules?: Record<string, PlanModuleConfig>
  /** False until the admin has saved this plan's modules (all on until then). */
  modulesSet?: boolean
  /** First-time offer: a lower price for a first period, open until a date. */
  intro?: PlanIntro | null
  limits: {
    maxActiveOffers: number | null
    maxActiveCombos: number | null
    maxActivePromotions: number | null
    maxPushPerMonth: number | null
    /** Customers a shop can notify per month (null = unlimited). */
    pushReachPerMonth?: number | null
    /** Notifications one customer can get from a shop per month (null = no cap). */
    pushPerCustomerPerMonth?: number | null
    /** WhatsApp offer messages a shop can send per month (null = unlimited, 0 = none). */
    whatsappPerMonth?: number | null
    /** AI answers a shop gets each month (null = unlimited, 0 = none). */
    aiAnswersPerMonth?: number | null
    maxOfferDays: number | null
    maxQrCodes: number | null
    maxGalleryImages: number | null
    maxProducts?: number | null
  }
  features: string[]
  badge: string | null
  isDefault: boolean
  /** False = hidden and can't be bought; shops already on it keep it. */
  isActive?: boolean
  /** Customers' email / phone on the notify screen. */
  customerDetails?: 'full' | 'masked'
  isFree: boolean
  sortOrder: number
}

export interface PlanModuleConfig {
  on: boolean
  /** Days from the start of the period; null = the whole period. */
  days: number | null
}

export interface PlanIntro {
  price: number
  days: number
  endsAt: string | null
  label: string | null
  active: boolean
}

/** One module's state for this shop right now. */
export interface ModuleAccess {
  allowed: boolean
  /** Why it is locked: not in the plan, its days ran out, the plan ended, or the admin turned it off. */
  reason: 'plan' | 'days' | 'expired' | 'off' | null
  /** When an allowed module stops (end of its days or of the plan). */
  until: string | null
}

export interface PlanAccess {
  /** Free days used up or a paid plan ended: menu only until a plan is bought. */
  expired: boolean
  endsAt: string | null
  daysLeft: number | null
  onFreePlan: boolean
  modules: Record<string, ModuleAccess>
}

export interface Subscription {
  id: string
  status: 'active' | 'cancelled' | 'expired'
  plan?: Plan
  price: number
  currency: string
  interval: string
  startsAt: string | null
  endsAt: string | null
  cancelledAt: string | null
  autoRenew: boolean
}

export interface PlanUsageItem {
  used: number
  limit: number | null
}

export interface SubscriptionState {
  plan: Plan | null
  subscription: Subscription | null
  usage: {
    activeOffers: PlanUsageItem
    activeCombos: PlanUsageItem
    activePromotions: PlanUsageItem
    galleryImages: PlanUsageItem
    qrCodes: PlanUsageItem
    products?: PlanUsageItem
  }
  /** Absent on an older server (everything open). */
  access?: PlanAccess
  /** Plans whose first-time offer this shop can still take. */
  introEligible?: string[]
}

export interface Invoice {
  id: string
  number: string
  planName: string
  amount: number
  currency: string
  status: 'paid' | 'pending' | 'failed' | 'refunded'
  periodStart: string | null
  periodEnd: string | null
  issuedAt: string | null
  paidAt: string | null
}

/** A metric value with its previous-period comparison (Milestone 12). */
export interface MetricTrend {
  value: number
  previous: number
  changePct: number | null
}

export interface AnalyticsSeriesPoint {
  date: string
  visits: number
  spins: number
  rewards: number
  redemptions: number
}

export interface AnalyticsTopOffer {
  uuid: string
  title: string
  type: string
  rewards: number
  redemptions: number
  redemptionRate: number
}

/** Metric keys that are trended over time / shown as headline tiles. */
export type AnalyticsMetricKey = 'visits' | 'spins' | 'rewards' | 'redemptions'

export interface AnalyticsData {
  range: { days: number; from: string; to: string }
  summary: {
    visits: MetricTrend
    spins: MetricTrend
    rewards: MetricTrend
    redemptions: MetricTrend
    uniqueCustomers: number
    repeatCustomerRate: number
    spinConversionRate: number
    redemptionRate: number
  }
  series: AnalyticsSeriesPoint[]
  topOffers: AnalyticsTopOffer[]
}

export type OfferType =
  | 'percentage'
  | 'flat'
  | 'bogo'
  | 'combo'
  | 'free_item'
  | 'cashback'
  | 'wallet_reward'
  | 'festival'
  | 'mystery'

export type OfferStatus = 'active' | 'scheduled' | 'expired' | 'sold_out' | 'archived'

export interface Offer {
  id: string
  title: string
  description: string | null
  type: OfferType
  typeLabel: string
  rewardValue: string | null
  imageUrl: string | null
  startsAt: string
  /** null = every day until the shop stops it. */
  endsAt: string | null
  /** Exact start and end, where the shop set them. Absent on an older API, as the four below. */
  liveFrom?: string | null
  liveUntil?: string | null
  /** "16:00"; null = all day. */
  dailyFrom?: string | null
  dailyTo?: string | null
  /** How many can be won a day; null = no limit. */
  perDay?: number | null
  totalQuantity: number | null
  remainingQuantity: number | null
  weight: number
  priority: number
  status: OfferStatus
  isArchived: boolean
  isLive: boolean
  premiumOnly: boolean
  visibility: string
  createdAt: string | null
}

/** Shape produced by the offer create/edit form. */
export interface OfferFormValues {
  title: string
  type: OfferType
  rewardValue?: string
  description?: string
  /** Every day until the shop stops it: the only way the panel makes them now. */
  always: true
  /** null takes them off again. */
  dailyFrom?: string | null
  dailyTo?: string | null
  perDay?: number | null
  totalQuantity?: string
  /** How often the spinner lands on it (1 rarely · 3 sometimes · 6 often). */
  weight?: number
  image?: File | null
}

/** Shape produced by the registration/profile form (before FormData encoding). */
export interface BusinessFormValues {
  name: string
  category: string
  description?: string
  phone?: string
  email?: string
  website?: string
  address?: string
  city?: string
  latitude?: string
  longitude?: string
  openingTime?: string
  closingTime?: string
  facebook?: string
  instagram?: string
  whatsapp?: string
  gst?: string
  logo?: File | null
  cover?: File | null
}

/**
 * Everything the browser needs to open Razorpay Checkout for a plan.
 *
 * Built server-side (POST business/subscription/checkout) — including `keyId`, so
 * the frontend ships no gateway configuration and a key rotation never needs a
 * redeploy. `amount` is in paise, matching what Checkout expects.
 */
export interface CheckoutSession {
  paymentId: string
  keyId: string
  orderId: string
  amount: number
  amountDisplay: number
  currency: string
  planKey: string
  planName: string
  name: string
  description: string
  themeColor: string | null
  logo: string | null
  prefill: { name: string; email: string; contact: string }
  notes: Record<string, string>
}

/** The signed handshake Checkout hands back; only the server can validate it. */
export interface PaymentHandshake {
  razorpayOrderId: string
  razorpayPaymentId: string
  razorpaySignature: string
}
