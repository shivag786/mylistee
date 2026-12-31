import type { PlayTimes } from '@/features/owner/prizeTime'
import type { PrizesLeft, WonReward } from '@/features/businesses/publicTypes'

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
  /** How many prizes a winner chooses from; 0 = only the layers on the way have one. */
  prizes: number
  /** When it stops for today; null = no closing time, or it waits for `nextAt`. */
  endsAt: string | null
  /** Shut, or no prize at this hour: when it opens. Absent on an older API, as the two below. */
  nextAt?: string | null
  left?: PrizesLeft | null
  /** The signed-in customer took today's prize; the next one comes tomorrow. */
  doneToday?: boolean
  /** The signed-in customer has won it here before. */
  won: boolean
}

export interface GamePrizeChoice {
  id: string
  name: string
  kind: 'product' | 'combo'
  normalPrice: number
  price: number
  /** Already in the customer's wallet, not used yet. */
  held: boolean
  /** How many can still be won today; null = no count to tell. */
  left?: number | null
}

export interface GameResult {
  won: boolean
  /** How far the tower counted. Absent on an older API, as `locked`. */
  layers?: number
  coins: number
  /** A prize waits; which one is told after the sign-in (then it is in `prizes`). */
  locked?: boolean
  prizes: GamePrizeChoice[]
  /** Today's prize of this game was taken before. */
  doneToday?: boolean
}

export interface GameClaim {
  reward: WonReward | null
  coinsEarned: number
  /** The shop's WhatsApp message about it is on its way. */
  whatsapp: boolean
}

/* ---- the shop's side ---- */

/** The hours of the day a prize can be won in ("16:00"), and how many a day; null = all day, no limit. */
interface PrizeTimes {
  from: string | null
  to: string | null
  perDay: number | null
}

export interface GameRunPrize extends PrizeTimes {
  id: string
  /** Won from this many layers on, even after losing; null = by finishing the game. */
  at: number | null
  leftToday: number | null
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
  startsAt: string
  /** null = every day until it is stopped. */
  endsAt: string | null
  prizes: GameRunPrize[]
}

/** One of the four boxes on the dashboard. */
export interface GameBox {
  game: AnyGame
  name: string
  /** null for the wheel. */
  level: number | null
  goal: number | null
  safe: SafePoint[]
  /** On now; a run set for later is in `run`, but not running. */
  running: boolean
  run: GameRun | null
  /** The hours and the day off, the same for every game. */
  times: PlayTimes
  /** Its last moment, the wheel's too; null = every day until it is stopped. */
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
  /** The dish, or the dish and its size (owner/sizes.ts). */
  productId: string
  /** With the size in it: "Momos (Half)". */
  name: string
  /** The two apart, for a small tag; absent where nothing has sizes. */
  dishName?: string
  size?: string | null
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
    show: number[]
    maxPrizes: number
    comboItems: { min: number; max: number }
    /** Layers on the way that can have a prize of their own, even after losing. */
    layers: number[]
    /** Till when a prize won right now works. */
    prizeUntil: string
  }
  menu: GameDish[]
  last: GameRun | null
  message: { ready: boolean; price: number | null; blockedReason: string | null } | null
  winners: GameWinner[]
  page: { current: number; last: number; total: number }
}

export interface PrizeDraft extends PrizeTimes {
  /** Won from this many layers on; null = by finishing the game. */
  at: number | null
  kind: 'product' | 'combo'
  items: { productId: string; quantity: number }[]
  price: number
}

export interface GameSetup {
  /** Every day until the shop stops it. */
  always: true
  show: number
  message: boolean
  prizes: PrizeDraft[]
}
