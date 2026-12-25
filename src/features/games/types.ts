import type { WonReward } from '@/features/businesses/publicTypes'

/** Food Tower games, in the order of their levels (config/games.php). */
export type GameKey = 'burger' | 'icecream' | 'cake'
/** Every game a shop runs: the wheel too. */
export type AnyGame = 'spin' | GameKey

/** Coins a player keeps from this many layers on, even after losing. */
export interface SafePoint {
  at: number
  /** 0 = none to win here now (coins off, or already taken today). */
  coins: number
  /** The shop's small prize, won from here on even after losing; it comes instead of the coins. */
  prize?: { name: string; normalPrice: number; price: number } | null
}

/** A game running at a shop, on its page. */
export interface ShopGame {
  game: GameKey
  name: string
  level: number
  goal: number
  safe: SafePoint[]
  /** How many prizes a winner chooses from. */
  prizes: number
  endsAt: string
  /** The signed-in customer has won it here before. */
  won: boolean
}

/** A game of the shop that has no prize now. */
export interface LockedGame {
  game: GameKey
  name: string
}

export interface GamePrizeChoice {
  id: string
  name: string
  kind: 'product' | 'combo'
  normalPrice: number
  price: number
  /** Already in the customer's wallet, not used yet. */
  held: boolean
}

export interface GameResult {
  won: boolean
  coins: number
  prizes: GamePrizeChoice[]
}

export interface GameClaim {
  reward: WonReward | null
  coinsEarned: number
  /** The shop's WhatsApp message about it is on its way. */
  whatsapp: boolean
}

/* ---- the shop's side ---- */

export interface GameRunPrize {
  id: string
  kind: 'product' | 'combo'
  name: string
  normalPrice: number
  price: number
  items: { productId: string; quantity: number }[]
  won: number
  used: number
}

export interface GameRun {
  id: string
  hours: number
  show: number
  message: boolean
  endsAt: string
  prizes: GameRunPrize[]
  /** Won from `at` layers on, even after losing. Absent on an older API. */
  safePrize?: (GameRunPrize & { at: number }) | null
}

/** One of the four boxes on the dashboard. */
export interface GameBox {
  game: AnyGame
  name: string
  /** null for the wheel. */
  level: number | null
  goal: number | null
  safe: SafePoint[]
  running: boolean
  run: GameRun | null
  /** When it stops, the wheel too. Absent on an older API. */
  endsAt?: string | null
  prizeCount: number
  /** Finished plays; for the wheel, customers who turned it. */
  players: number
  /** Different customers who won. */
  people: number
  won: number
  used: number
}

/** A dish a prize can be made of, at what customers pay for it today. */
export interface GameDish {
  productId: string
  name: string
  category: string | null
  imageUrl: string | null
  mrp: number | null
  price: number
}

export interface GameWinner {
  id: string
  name: string
  prize: string
  status: 'active' | 'redeemed' | 'expired'
  wonAt: string | null
  usedAt: string | null
  /** Till when it can be used. */
  expiresAt: string | null
}

export interface GamePage extends GameBox {
  choices: {
    hours: number[]
    show: number[]
    maxPrizes: number
    comboItems: { min: number; max: number }
    /** Layers after which a small prize is sure; null where the game has none. */
    safePrizeAt?: number | null
    /** Till when a prize won right now works. */
    prizeUntil: string
  }
  menu: GameDish[]
  last: GameRun | null
  message: { ready: boolean; price: number | null; blockedReason: string | null } | null
  winners: GameWinner[]
  page: { current: number; last: number; total: number }
}

export interface PrizeDraft {
  kind: 'product' | 'combo'
  items: { productId: string; quantity: number }[]
  price: number
}

export interface GameSetup {
  hours: number
  show: number
  message: boolean
  prizes: PrizeDraft[]
  /** The small prize that stays after losing; only where the game has a place for it. */
  safePrize?: PrizeDraft | null
}
