/** Combo builder types (Phase 7.3). */

export interface ComboItem {
  productId: string
  /** The size's id and its name ("Half"); null for a dish without sizes. Absent on an older API. */
  variant?: string | null
  size?: string | null
  name: string | null
  imageUrl: string | null
  sellingPrice: number | null
  quantity: number
}

export interface Combo {
  id: string
  name: string
  imageUrl: string | null
  comboPrice: number
  totalPrice: number
  totalMrp: number
  savings: number
  coinsEarned: number | null
  walletCoinsAccepted: boolean
  /** Max Listee coins a customer may spend on this combo (0 = none). */
  coinsAccepted: number
  nextVisitCoupon: string | null
  bonusReward: string | null
  items: ComboItem[]
  startsAt: string | null
  endsAt: string | null
  autoEnable: boolean
  autoDisable: boolean
  isVisible: boolean
  isActiveNow: boolean
  position: number
}

export interface ComboItemInput {
  product_id: string
  variant?: string | null
  quantity: number
}

export interface ComboFormValues {
  /** null = let the server name it after its items. */
  name: string | null
  combo_price: number
  product_category_id?: string | null
  coins_earned?: number | null
  wallet_coins_accepted?: boolean
  coins_accepted?: number | null
  next_visit_coupon?: string | null
  bonus_reward?: string | null
  starts_at?: string | null
  ends_at?: string | null
  auto_enable?: boolean
  auto_disable?: boolean
  is_visible?: boolean
  items: ComboItemInput[]
  image?: File | null
}

/** How many different dishes a combo can have. */
export const COMBO_DISHES = { min: 2, max: 5 } as const
