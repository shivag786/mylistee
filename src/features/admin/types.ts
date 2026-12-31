import type { HomeSectionSetting } from '@/features/home/homeSections'
import type { LandingContent } from '@/features/landing/landingContent'
import type { SeoSettings } from '@/features/seo/seoTypes'
import type { Plan } from '@/features/owner/types'
import type { PaginationMeta } from '@/types/api'

export type { Plan }

/** The wheel and the games of all shops together, in the period asked for (from the first day on the dashboard). */
export interface PlayTotals {
  shops: number
  shopsOn: number
  plays: number
  playsToday: number
  won: number
  taken: number
}

export interface AdminDashboard {
  stats: {
    totalCustomers: number
    activeCustomers: number
    totalBusinesses: number
    verifiedBusinesses: number
    pendingBusinesses: number
    activeOffers: number
    spinsToday: number
    visitsToday: number
    redemptionsToday: number
    activeSubscriptions: number
    revenueTotal: number
    revenueThisMonth: number
    pendingApprovals: number
  }
  growth: { date: string; customers: number; businesses: number }[]
  plays: PlayTotals
  health: { database: string; cache: string; queue: string }
}

export type BusinessStatus = 'active' | 'pending' | 'suspended' | 'rejected'
export type CustomerStatus = 'active' | 'suspended' | 'blocked'

export interface AdminBusiness {
  id: string
  name: string
  slug: string
  /** What the shop's permanent QR opens. */
  qrUrl?: string
  ownerName: string | null
  ownerEmail: string | null
  ownerMobile: string | null
  ownerPin: string | null
  category: string | null
  categoryId: string | null
  description: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  phone: string | null
  email: string | null
  website: string | null
  facebook: string | null
  instagram: string | null
  whatsapp: string | null
  gst: string | null
  openingTime: string | null
  closingTime: string | null
  logoUrl: string | null
  coverUrl: string | null
  status: BusinessStatus
  verified: boolean
  featured: boolean
  /** The owner's own switches: Listee Pay, online orders and table QR orders. */
  onlinePayHidden?: boolean
  ordersPaused?: boolean
  tableOrdersPaused?: boolean
  averageRating: number
  totalReviews: number
  totalVisits: number
  totalSpins: number
  createdAt: string | null
}

/** Editable business fields for the admin edit form. */
export interface BusinessUpdateInput {
  name: string
  /** New login mobile for the owner (only when it changes). */
  ownerMobile?: string
  categoryId?: string | null
  description?: string | null
  address?: string | null
  /** Sent as numbers or null — a business without both cannot be distance-sorted. */
  latitude?: number | null
  longitude?: number | null
  phone?: string | null
  email?: string | null
  website?: string | null
  facebook?: string | null
  instagram?: string | null
  whatsapp?: string | null
  gst?: string | null
  openingTime?: string | null
  closingTime?: string | null
  status?: string
}

export interface AdminCustomer {
  id: string
  name: string
  email: string
  avatarUrl: string | null
  phone: string | null
  role: string
  status: CustomerStatus
  /** Shows the games to shops: spins and wins any number of times. */
  isDemo: boolean
  spins: number
  rewards: number
  createdAt: string | null
  lastLoginAt: string | null
}

export interface AdminOffer {
  id: string
  title: string
  type: string
  rewardValue: string | null
  status: string
  businessName: string | null
  businessSlug: string | null
  startsAt: string | null
  endsAt: string | null
  createdAt: string | null
}

export interface AdminReview {
  id: string
  /** Null when a review-link reviewer skipped the overall star. */
  rating: number | null
  comment: string | null
  status: string
  customerName: string | null
  businessName: string | null
  businessSlug: string | null
  /** How many customers reported it from the app. */
  reportsCount?: number
  /** Report reasons with their counts, e.g. { spam: 2, offensive: 1 }. */
  reportReasons?: Record<string, number>
  createdAt: string | null
}

export interface AuditLog {
  id: string
  action: string
  description: string | null
  actorName: string
  subjectType: string | null
  subjectId: number | null
  meta: Record<string, unknown> | null
  ipAddress: string | null
  createdAt: string | null
}

export interface FeatureFlag {
  id: number
  key: string
  name: string
  description: string | null
  enabled: boolean
}

export interface CmsPage {
  id: string
  slug: string
  title: string
  body: string | null
  status: string
  updatedAt: string | null
}

export interface PlatformSettings {
  brandName: string
  supportEmail: string
  supportPhone: string
  /** The number on the website's WhatsApp buttons ('' = supportPhone). */
  supportWhatsapp: string
  /** Play Store page of the customer app (Listee). '' = not set. */
  playStoreCustomerUrl: string
  /** Play Store page of the vendor app (Listee Business). '' = not set. */
  playStoreVendorUrl: string
  customerAppMinVersion: string
  customerAppLatestVersion: string
  vendorAppMinVersion: string
  vendorAppLatestVersion: string
  appUpdateMessage: string
  currency: string
  timezone: string
  defaultLanguage: string
  maintenanceMode: boolean
  maintenanceMessage: string
  /** The admin's own uploaded order sound; which sound is in use is OrderSoundState. */
  orderSoundUrl: string | null

  /** Razorpay, set here instead of the server's .env. Empty falls back to .env. */
  razorpayKeyId: string
  /**
   * Always '' when read -- the API never returns a secret. Send a value only to
   * replace the stored one; blank keeps it.
   */
  razorpayKeySecret: string
  razorpayWebhookSecret: string
  /** Whether a secret is stored, since the value itself is never sent back. */
  razorpayKeySecretSet: boolean
  razorpayWebhookSecretSet: boolean
  /** Personal link: free trial days and pack prices (₹). */
  personalLinkTrialDays: number
  personalLinkPrice30: number
  personalLinkPrice90: number
  personalLinkPrice365: number
  /** Daily expiry reminders — off until an admin turns them on. */
  personalLinkReminderEnabled: boolean
  personalLinkReminderDays: number
  personalLinkReminderTitle: string
  personalLinkReminderBody: string
  personalLinkReminderEmail: boolean
  /** Gmail used to email reminders; the App Password is write-only. */
  gmailAddress: string
  gmailAppPassword: string
  gmailAppPasswordSet: boolean
  /** Convenience fee added to a customer's online payment, in percent. */
  razorpayFeePercent: number

  /** Customer sign-in methods. The server keeps at least one on. */
  loginGoogle: boolean
  loginMobile: boolean
  spinShowCounts: boolean
  customerSoundsEnabled?: boolean
  customerSoundPlacedUrl?: string | null
  customerSoundAcceptedUrl?: string | null
  aiEnabled?: boolean
  aiProvider?: 'gemini' | 'openai'
  geminiApiKey?: string
  geminiApiKeySet?: boolean
  geminiModel?: string
  openaiApiKey?: string
  openaiApiKeySet?: boolean
  openaiModel?: string
  aiMonthlyLimit?: number
  /** AI menu scans (photo/PDF → dishes) per shop per month; every plan. */
  aiMenuScanLimit?: number

  /** App theme — "#rrggbb" colours and Google Font names (see brandTheme.ts). */
  themePrimary: string
  themeSecondary: string
  themeAccent: string
  themeSuccess: string
  themeInfo: string
  themeWarning: string
  themeDanger: string
  themeBackground: string
  themeSurface: string
  themeText: string
  themeFont: string
  themeHeadingFont: string
  /** Tint shop-page menu cards with each dish's colours. */
  menuCardColors: boolean
  /** Customer home sections in order; null = the built-in order. */
  homeLayout: HomeSectionSetting[] | null
  /** What `/` shows signed-out visitors: the shop feed or the landing page. */
  homePage: 'shops' | 'landing' | 'join'
  /** Landing page content; null = the built-in content. */
  landingPage: LandingContent | null
  /** Search and social tags; null = the built-in ones. */
  seo: SeoSettings | null

  /** Optional theme colours; '' or null = follow the main palette. */
  themeHeader: string | null
  themeNav: string | null
  themeNavActive: string | null
  themeGradientFrom: string | null
  themeGradientTo: string | null
  themeStar: string | null
  themeOffer: string | null
  themeMode: 'light' | 'dark' | 'system'
  themeDarkBackground: string
  themeDarkSurface: string
  themeDarkText: string
  themeRadius: 'sharp' | 'rounded' | 'pill'
  themeTextSize: 'small' | 'normal' | 'large'
  /** App icon: drawn from the theme ('auto') or an uploaded image ('upload'). */
  appIconMode: 'auto' | 'upload'
  appIconVersion: string | null
}

export interface FraudSignals {
  summary: { excessiveSpins: number; sharedIps: number; highRisk: number }
  excessiveSpins: { name: string; email: string; spins: number; risk: 'high' | 'medium' }[]
  sharedIps: { ip: string; accounts: number; spins: number; risk: 'high' | 'medium' }[]
}

export interface ListFilters {
  search?: string
  status?: string
  page?: number
  perPage?: number
}

// ---- Revenue (admin) ----

export interface RevenueSummary {
  totalRevenue: number
  thisMonthRevenue: number
  activeSubscriptions: number
  mrr: number
}

export interface RevenueRow {
  id: string
  businessName: string | null
  businessSlug: string | null
  planName: string
  price: number
  currency: string
  interval: string
  status: 'active' | 'cancelled' | 'expired'
  autoRenew: boolean
  totalPaid: number
  startedAt: string | null
  endsAt: string | null
  cancelledAt: string | null
}

export interface RevenueResponse {
  summary: RevenueSummary
  rows: RevenueRow[]
  meta: {
    currentPage: number
    lastPage: number
    perPage: number
    total: number
  }
}

export interface RevenueFilters {
  search?: string
  status?: string
  plan?: string
  sort?: 'newest' | 'revenue' | 'price'
  page?: number
  perPage?: number
}

// ---- Gateway payments (admin) ----

export type PaymentStatus = 'created' | 'authorized' | 'captured' | 'failed' | 'refunded'

/** One Razorpay payment attempt, including the ones that never completed. */
export interface AdminPayment {
  id: string
  gateway: string
  orderId: string
  paymentId: string | null
  status: PaymentStatus
  amount: number
  currency: string
  method: string | null
  refundedAmount: number
  /** How much of a captured payment can still be sent back. */
  refundableAmount: number
  errorCode: string | null
  errorDescription: string | null
  paidAt: string | null
  failedAt: string | null
  refundedAt: string | null
  createdAt: string | null
  /** What the money was for: a business plan, or a customer's order. */
  kind?: 'plan' | 'order'
  orderToken?: string | null
  orderUuid?: string | null
  customerName?: string | null
  planName?: string
  businessName?: string
  invoiceNumber?: string | null
}

/**
 * The payments endpoint puts running totals in the envelope `meta` alongside the
 * page info, so the header figures do not need a second request.
 */
export interface PaymentsPage {
  items: AdminPayment[]
  meta: PaginationMeta & {
    /** Plan payments only -- the platform's own money. */
    capturedTotal: number
    refundedTotal: number
    /** Order payments, taken on behalf of shops and owed to them. */
    orderCapturedTotal?: number
    orderRefundedTotal?: number
  }
}

export interface PaymentFilters {
  search?: string
  status?: string
  /** Plans and orders share one table; narrow to either. */
  kind?: 'plan' | 'order'
  page?: number
  perPage?: number
}

// ---- Orders (admin) ----

/** How an order's bill was settled. */
export type OrderPaymentType = 'cod' | 'online' | 'partial'

export interface AdminOrder {
  id: string
  token: string
  status: string
  statusLabel: string
  businessName: string | null
  businessSlug: string | null
  customerName: string | null
  /** Phone for a mobile sign-up, email for a Google one. */
  customerContact: string | null
  serviceLabel: string
  itemCount: number | null
  total: number
  paymentType: OrderPaymentType
  onlineAmount: number
  convenienceFee: number
  paidOnline: boolean
  amountDue: number
  /** The latest Razorpay attempt, or null for a cash order. */
  payment: {
    id: string
    status: PaymentStatus
    gatewayPaymentId: string | null
    gatewayOrderId: string
    method: string | null
    amount: number
    refundedAmount: number
    errorDescription: string | null
  } | null
  placedAt: string | null
  createdAt: string | null
}

export interface OrdersPage {
  items: AdminOrder[]
  meta: PaginationMeta & {
    /** Orders still waiting on their online payment, platform-wide. */
    awaitingPayment: number
  }
}

export interface OrderFilters {
  search?: string
  status?: string
  payment?: OrderPaymentType
  page?: number
  perPage?: number
}

// ---- Homepage banners (admin) ----

export type BannerPlacement = 'home_top' | 'home_after_combos'

export interface AdminBanner {
  id: string
  title: string
  imageUrl: string | null
  linkUrl: string | null
  placement: BannerPlacement
  placementLabel: string
  position: number
  startsAt: string | null
  endsAt: string | null
  isActive: boolean
  isLive: boolean
  createdAt: string | null
}

/** Fields the banner form edits; `image` is the freshly chosen file, if any. */
export interface BannerInput {
  title: string
  linkUrl?: string | null
  placement: BannerPlacement
  startsAt?: string | null
  endsAt?: string | null
  isActive?: boolean
  image?: File | null
}

// ---- Business Import Engine (SPEC-011) ----

/** Normalized, unsaved preview returned by the importer. */
export interface ImportPreview {
  source: string
  sourceLabel: string
  sourceUrl: string
  placeId: string | null
  name: string | null
  phone: string | null
  website: string | null
  address: string | null
  latitude: number | null
  longitude: number | null
  categories: string[]
  category: string | null
  openingHours: { weekdayDescriptions?: string[] } & Record<string, unknown>
  rating: number | null
  reviewCount: number | null
  businessStatus: string | null
  primaryImageUrl: string | null
  secondaryImageUrl: string | null
}

export interface ImportPreviewResult {
  preview: ImportPreview
  /** An existing business this import matches, or null. */
  duplicate: AdminBusiness | null
}

/** Admin-confirmed field values written on import. */
export interface ImportApplyFields {
  name?: string | null
  phone?: string | null
  website?: string | null
  address?: string | null
  latitude?: number | null
  longitude?: number | null
  category?: string | null
  openingTime?: string | null
  closingTime?: string | null
  rating?: number | null
  reviewCount?: number | null
  businessStatus?: string | null
  primaryImageUrl?: string | null
  secondaryImageUrl?: string | null
}

export interface ImportApplyInput {
  source?: string
  url: string
  placeId?: string | null
  mode: 'create' | 'update' | 'ignore'
  businessId?: string | null
  fields?: ImportApplyFields
}

export interface ImportApplyResult {
  business: AdminBusiness | null
  mode: string
  updatedFields: string[]
  updatedCount: number
}

export interface ImportLog {
  id: string
  source: string
  sourceUrl: string | null
  placeId: string | null
  status: string
  updatedFields: string[]
  message: string | null
  importedBy: string
  businessId: string | null
  businessName: string | null
  ipAddress: string | null
  createdAt: string | null
}

// ---- Master categories (Phase 7.1) ----

export interface AdminCategory {
  id: string
  name: string
  slug: string
  icon: string | null
  imageUrl: string | null
  description: string | null
  altText: string | null
  position: number
  status: string
  showOnHomepage: boolean
  showInSearch: boolean
  /** Which vendor-app tools shops in this category get. */
  businessType: BusinessType
  businessCount: number
  createdAt: string | null
  updatedAt: string | null
}

/** Fields the admin form edits; `image` is the freshly cropped file, if any. */
export interface CategoryInput {
  name: string
  description?: string
  altText?: string
  icon?: string
  status?: string
  showOnHomepage?: boolean
  showInSearch?: boolean
  businessType?: BusinessType
  image?: File | null
}

/** Kind of shop: food & bakery get the kitchen screen in the vendor app. */
export type BusinessType = 'food' | 'bakery' | 'retail' | 'service'

export interface CategoryRequestItem {
  id: string
  name: string
  sampleImageUrl: string | null
  status: 'pending' | 'approved' | 'rejected'
  reviewNote: string | null
  requestedBy: string | null
  businessName: string | null
  reviewedAt: string | null
  createdAt: string | null
}

// ---- Broadcast (push notifications) ----
export type BroadcastTarget = 'all' | 'customers' | 'owners' | 'shop_customers' | 'test'

export interface BroadcastInput {
  title: string
  body?: string
  link?: string
  target: BroadcastTarget
  /** shop_customers: the shop. */
  businessId?: string
  /** shop_customers: which of its customers. */
  audience?: string
  /** owners: only shops in this category. */
  categoryId?: string
}

export interface BroadcastItem {
  id: string
  title: string
  body: string | null
  link: string | null
  target: BroadcastTarget
  audienceLabel: string
  recipients: number
  /** Of the recipients, how many have the app with notifications on. */
  reachable: number
  /** Pushes Firebase accepted (null until sent). */
  pushed: number | null
  failed: number | null
  status: 'queued' | 'sending' | 'sent' | 'failed'
  createdAt: string | null
  sentAt: string | null
}

export interface BroadcastOverview {
  pushConfigured: boolean
  shopAudiences: { key: string; label: string }[]
  items: BroadcastItem[]
}

/** GET /admin/settings/order-sounds */
export interface OrderSoundState {
  current: { key: string | null; name: string; url: string | null }
  options: { key: string; name: string; about: string; url: string }[]
  uploadedUrl: string | null
}
