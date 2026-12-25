import { Bird, Droplets, Star, Timer, ThermometerSun, Waves, type LucideIcon } from 'lucide-react'
import burger from '@/assets/games/burger.webp'
import cake from '@/assets/games/cake.webp'
import icecream from '@/assets/games/icecream.webp'
import type { GameKey } from './types'

/** Pictures and words of each game, for the shop page and the vendor panel. */
export const GAME_PICTURE: Record<GameKey, string> = { burger, icecream, cake }

export const GAME_WORDS: Record<
  GameKey,
  { tip: string; dangers: { icon: LucideIcon; text: string }[] }
> = {
  burger: {
    tip: 'Layer beech mein aaye, tab ek baar tap karo.',
    dangers: [
      { icon: Droplets, text: 'Makkhan wali layer par phislan' },
      { icon: Star, text: 'Sone ki layer 2 ginegi' },
    ],
  },
  icecream: {
    tip: 'Garmi hai! Scoop pighalne se pehle girao, par kauwe ke upar nahi.',
    dangers: [
      { icon: ThermometerSun, text: 'Scoop pighalta hai' },
      { icon: Bird, text: 'Kauwa scoop chura leta hai' },
      { icon: Droplets, text: 'Sauce par phislan' },
    ],
  },
  cake: {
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
