import type { ShopGame } from '@/features/games/types'
import type { LootLanguage } from '@/features/loot/types'
import type { ShopPerks } from '@/features/rewards/types'
/** Customer-facing (public) business profile + spin types — mirror the Laravel
 * PublicBusinessResource / RewardResource. */
import type { ServiceType } from '@/features/orders/serviceTypes'

export interface PublicOffer {
  id: string
  title: string
  description: string | null
  type: string
  typeLabel: string
  rewardValue: string | null
  imageUrl: string | null
}

export interface PublicGalleryImage {
  id: string
  url: string | null
  sortOrder: number
}

export interface PublicProduct {
  id: string
  name: string
  description: string | null
  imageUrl: string | null
  mrp: number | null
  sellingPrice: number
  discountPercent: number
  effectivePrice?: number
  activeOffer?: { id: string; name: string; type: string } | null
  /** Any active promotion (all types) with its type + short label. */
  promo?: { name: string; type: string; typeLabel: string; label: string; endsAt?: string | null; window?: string | null } | null
  foodType: 'veg' | 'non_veg' | 'egg' | null
  /** Sizes to pick one of; `sellingPrice` is after the product's discount. */
  variants?: PublicVariant[]
  /** Extras to add any of, priced on top. */
  addons?: { id: string; name: string; price: number }[]
  isTodaysSpecial: boolean
  isBestseller: boolean
  isRecommended: boolean
  /** Units ordered in the recent window (null when never ordered). */
  orderCount?: number | null
  /** True once it clears the "most ordered" threshold — drives the Popular badge. */
  isPopular?: boolean
  inStock: boolean
  /** Units left when the shop counts stock; null otherwise. */
  stockQty?: number | null
}

export interface PublicMenuSection {
  id: string
  name: string
  products: PublicProduct[]
}

export interface PublicComboItem {
  productId: string | null
  name: string | null
  imageUrl: string | null
  /** The item's own price, for "bought separately". */
  sellingPrice?: number | null
  quantity: number
}

export interface PublicCombo {
  id: string
  name: string
  imageUrl: string | null
  comboPrice: number
  totalPrice: number
  savings: number
  coinsEarned: number | null
  /** Max Listee coins a customer may spend on this combo (0 = none). */
  coinsAccepted: number
  /** Units ordered in the recent window (null when never ordered). */
  orderCount?: number | null
  /** True once it clears the "most ordered" threshold — drives the Popular badge. */
  isPopular?: boolean
  items: PublicComboItem[]
  isActiveNow: boolean
  /** When the combo stops showing (ISO); null = runs until turned off. */
  endsAt?: string | null
}

/** A business's fulfilment config for the checkout picker (Phase 7.6). */
/**
 * What checkout may offer at a shop. The server has already applied the
 * gateway's availability to the shop's own choice, so the client never has to
 * re-derive the rule -- and can never offer something the server would refuse.
 */
export interface PublicPaymentOptions {
  onlineAvailable: boolean
  codAvailable: boolean
  /** Pay the shop's own UPI from the order page (absent on an older API). */
  upiAvailable?: boolean
  paymentMode: 'full' | 'partial'
  partialPercent: number
  /** Convenience fee on the online share, in percent. */
  feePercent: number
}

export interface PublicServiceConfig {
  modes: ServiceType[]
  defaultMode: ServiceType
  deliveryFee: number
  /** Absent on an API from before online payment -- treat as cash only. */
  payment?: PublicPaymentOptions
  /** A stall / cart has no tables (absent on older APIs: tables). */
  layout?: 'tables' | 'counter'
  /** The shop's usual making time in minutes. */
  prepMinutes?: number
  showCountdown?: boolean
  /** The customer may pick a later pickup time. */
  pickupLater?: boolean
}

/** A dine-in table the customer can pick (Phase 7.6). */
export interface PublicTable {
  id: string
  label: string
  capacity: number | null
}

export interface PublicBusiness {
  id: string
  name: string
  slug: string
  description: string | null
  category: string | null
  logoUrl: string | null
  coverUrl: string | null
  address: string | null
  city?: string | null
  latitude: number | null
  longitude: number | null
  openingTime: string | null
  closingTime: string | null
  isOpen: boolean
  /** Owner closed the shop until this time (ISO); null = not closed. */
  closedUntil?: string | null
  closedNote?: string | null
  /** Not taking online orders right now (someone at a table: see tableOrdersPaused). */
  ordersPaused?: boolean
  /** Not taking orders from a scanned table QR right now. */
  tableOrdersPaused?: boolean
  /** Premium: arriving by link/QR keeps the customer inside this shop. */
  storeMode?: boolean
  /** The shop takes table bookings from home. */
  tableBooking?: boolean
  /** The shop takes custom cake orders ("Design your own cake"). */
  customCakes?: boolean
  /** New shop on Listee: the menu is shown, ordering is not open yet. */
  menuOnly?: boolean
  phone: string | null
  website: string | null
  facebook: string | null
  instagram: string | null
  whatsapp: string | null
  averageRating: number
  totalReviews: number
  /** How many customers follow this shop. Visible to everyone, signed in or not. */
  followersCount: number
  /** Whether the current viewer follows it. Always false when signed out. */
  isFollowing: boolean
  gallery: PublicGalleryImage[]
  offers: PublicOffer[]
  menu: PublicMenuSection[]
  combos: PublicCombo[]
  service: PublicServiceConfig
  tables: PublicTable[]
}

export interface PrizesLeft {
  count: number
  /** False when other prizes on it have no count. */
  all: boolean
}

export interface SpinState {
  available: boolean
  requiresLogin: boolean
  /** When it can no longer be turned: the shop closes, or its prizes end. Absent on an older API. */
  endsAt?: string | null
  /** It has prizes but waits for the shop, or for a prize's hours: when it opens. */
  opensAt?: string | null
  /** How many prizes can still be won today, and whether that is all of them; null = no count to tell. */
  left?: PrizesLeft | null
  /** One slice says "better luck next time", as the shop chose. */
  luck?: boolean
  alreadySpunToday: boolean | null
  /** Coins that may be in the box; 0 or absent = none here. */
  coins?: number
  /** Customers who really opened a box here; null or absent while too few did. */
  opened?: { people: number; period: 'today' | 'week' } | null
}

/** The page as search engines and link previews are told about it. */
export interface ShopSeo {
  title: string
  description: string
  image: string | null
  url: string
  jsonLd: Record<string, unknown>
  /** Other shops of the city to link; empty where the shop keeps to itself. */
  moreShops: { name: string; slug: string }[]
}

export interface PublicBusinessResponse {
  business: PublicBusiness
  spin: SpinState
  /** Food Tower games running now. Absent on an older API. */
  games?: ShopGame[]
  /** Listee Loot, where the admin turned it on; null = not offered. Absent on an older API. */
  loot?: { language: LootLanguage } | null
  /** The shop has the games, running or not: its page opens with the shop front. */
  gameZone?: boolean
  /** The festival the shop front wears today (features/businesses/festivals.ts). */
  festival?: string | null
  /** Bill discount, come-back, loyalty progress and coupons. Absent on an older API. */
  perks?: ShopPerks
  /** Absent on an older API. */
  seo?: ShopSeo
}

export interface WonReward {
  id: string
  code: string
  title: string
  rewardValue: string | null
  /** Before and now, in rupees; null when it is not on something priced. Absent on an older API. */
  normalPrice?: number | null
  payPrice?: number | null
  /** Where it was won. */
  source?: 'spin' | 'game' | 'other'
  /** Which game it was won in; only in the wallet's list, absent on an older API. */
  game?: string | null
  type: string | null
  status: 'active' | 'redeemed' | 'expired'
  wonAt: string | null
  expiresAt: string | null
  redeemedAt: string | null
  business: { id: string | null; name: string | null; slug: string | null; logoUrl: string | null }
}

/** Where the wheel stopped: turn it again, or a locked box to open with `token`. */
export interface SpinDraw {
  /** `luck`: better luck next time, today's spin is used. */
  result: 'again' | 'box' | 'luck'
  token: string
}

/** What was in the box: a shop prize, or coins (then `reward` is null). */
export interface SpinResult {
  reward: WonReward | null
  coinsEarned: number
}

/**
 * One way to buy a product: a type ("Fried"), a size ("Half") or both, with an
 * optional quantity ("6 pcs"). `label` reads them together; `sellingPrice` is
 * after the product's own discount.
 */
export interface PublicVariant {
  id: string
  type?: string | null
  name: string
  qty?: string | null
  label?: string
  price: number
  sellingPrice: number
  /** After today's offer on this size. */
  effectivePrice?: number
}
