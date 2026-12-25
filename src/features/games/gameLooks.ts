import { Bird, Droplets, Star, Timer, ThermometerSun, Waves, type LucideIcon } from 'lucide-react'
import burger from '@/assets/games/burger.webp'
import cake from '@/assets/games/cake.webp'
import icecream from '@/assets/games/icecream.webp'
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
    say: 'Mujhe bana paoge?',
    tip: 'Layer beech mein aaye, tab ek baar tap karo.',
    dangers: [
      { icon: Droplets, text: 'Makkhan wali layer par phislan' },
      { icon: Star, text: 'Sone ki layer 2 ginegi' },
    ],
  },
  icecream: {
    say: 'Jaldi, pighal raha hoon!',
    tip: 'Garmi hai! Scoop pighalne se pehle girao, par kauwe ke upar nahi.',
    dangers: [
      { icon: ThermometerSun, text: 'Scoop pighalta hai' },
      { icon: Bird, text: 'Kauwa scoop chura leta hai' },
      { icon: Droplets, text: 'Sauce par phislan' },
    ],
  },
  cake: {
    say: 'Party shuru karein?',
    tip: 'Party shuru hone wali hai. Time se pehle cake banao, phir mombatti jalao.',
    dangers: [
      { icon: Timer, text: '28 second ka timer, Perfect par +1' },
      { icon: Waves, text: 'Tower zor se hilta hai' },
      { icon: Bird, text: 'Kauwa aur phislan dono' },
    ],
  },
}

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
