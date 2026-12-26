import { Bird, Droplets, Star, Timer, ThermometerSun, Waves, type LucideIcon } from 'lucide-react'
import burger from '@/assets/games/burger.webp'
import cake from '@/assets/games/cake.webp'
import icecream from '@/assets/games/icecream.webp'
import { formatClockTime } from '@/utils/format'
import type { AnyGame, GameKey } from './types'

/** Each game as a character in the shop window: its layers from the plate up, which one wears the face, and how far (px) the face sits below that layer's middle. */
export const GAME_FACE: Record<GameKey, { stack: string[]; eyes: number; drop: number }> = {
  burger: { stack: ['base', 'salad', 'tikki', 'cheese', 'tomato', 'crown'], eyes: 2, drop: 19 },
  icecream: { stack: ['i_base', 'i_straw', 'i_mango', 'i_mint', 'i_top'], eyes: 0, drop: 8 },
  cake: { stack: ['c_base', 'c_cream', 'c_van', 'c_berry', 'c_choc', 'c_top'], eyes: 2, drop: 19 },
}

/** Pictures and words of each game, for the shop page and the vendor panel. */
export const GAME_PICTURE: Record<GameKey, string> = { burger, icecream, cake }

export const GAME_WORDS: Record<
  GameKey,
  { say: string; tip: string; dangers: { icon: LucideIcon; text: string }[] }
> = {
  burger: {
    say: 'Can you build me?',
    tip: 'Tap once when the layer is in the middle.',
    dangers: [
      { icon: Droplets, text: 'Buttery layers are slippery' },
      { icon: Star, text: 'A golden layer counts as 2' },
    ],
  },
  icecream: {
    say: 'Hurry, I’m melting!',
    tip: 'It’s hot! Drop the scoop before it melts, but not on the crow.',
    dangers: [
      { icon: ThermometerSun, text: 'The scoop melts' },
      { icon: Bird, text: 'A crow steals the scoop' },
      { icon: Droplets, text: 'Sauce is slippery' },
    ],
  },
  cake: {
    say: 'Shall we party?',
    tip: 'The party is about to start. Build the cake in time, then light the candles.',
    dangers: [
      { icon: Timer, text: '28 second timer, +1 for a Perfect' },
      { icon: Waves, text: 'The tower sways hard' },
      { icon: Bird, text: 'Crows and slippery layers' },
    ],
  },
}

/** What there is to win, on a game's start card: by finishing it, and from `safeAt` layers on. */
export const prizeLine = (prizes: number, safeAt?: number | null) =>
  safeAt
    ? prizes > 0
      ? `${safeAt} layers win a prize too!`
      : `Stack ${safeAt} layers, win a prize`
    : prizes > 1
      ? `Win 1 of ${prizes} prizes`
      : 'Win it, the prize is yours'
export const SPIN_LINE = '1 free spin every day'
/** The shop's hours, which the wheel and every game keep; null = none given. */
export const hoursLine = (from?: string | null, to?: string | null) =>
  from && to && from !== to ? `Open ${formatClockTime(from)} to ${formatClockTime(to)}` : null

/** The canvas game is fetched only when someone opens it. */
export const loadGame = () => import('./engine/towerGame')

/** The games in the shop's panel, in their order. */
export const GAME_TABS: { game: AnyGame; label: string }[] = [
  { game: 'spin', label: 'Spin' },
  { game: 'burger', label: 'Burger' },
  { game: 'icecream', label: 'Ice cream' },
  { game: 'cake', label: 'Cake' },
]

/** The game named in an address; null when there is none like it. */
export const knownGame = (name: string | undefined): AnyGame | null =>
  GAME_TABS.find((g) => g.game === name)?.game ?? null
