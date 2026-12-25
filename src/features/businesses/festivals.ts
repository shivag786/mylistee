/** Festival looks of the shop front. Colours: styles/festivals.css. Days: the server (config/festivals.php). */
import snowcap from '@/assets/festivals/snowcap.svg?url'
import valentinePin from '@/assets/festivals/valentine-pin.svg?url'

export type FestivalKey =
  'xmas' | 'newyear' | 'lohri' | 'sankranti' | 'republic' | 'basant' | 'valentine'

/** Where the food wears it: on the head, behind the ear, over the eyes, on the chest, in the hand. */
export type WearAt = 'top' | 'ear' | 'eyes' | 'side' | 'hand'

export interface Wear {
  url: string
  width: number
  height: number
  at: WearAt
}

export type FallingBit = 'snow' | 'confetti' | 'spark' | 'petal' | 'tricolour' | 'heart'

export interface Festival {
  key: FestivalKey
  /** The words over the games. */
  hook: string
  /** What the games say, in turn. */
  say: [string, string]
  wear: Wear
  /** Small on the shop's logo. */
  pin: string
  /** Along the top of the board. */
  cap: string | null
  falls: FallingBit | null
  scene: string
  /** Along the awning. */
  string: string
  /** Where the lamps were; null = nothing hangs. */
  hang: string | null
}

const PICTURES = import.meta.glob<string>('@/assets/festivals/*.svg', {
  eager: true,
  query: '?url',
  import: 'default',
})
const picture = (name: string): string | null =>
  Object.entries(PICTURES).find(([path]) => path.endsWith(`/${name}.svg`))?.[1] ?? null

type Words = Pick<Festival, 'hook' | 'say' | 'falls'> & {
  wear: [number, number, WearAt]
  cap?: string
  pin?: string
}

const LOOKS: Record<FestivalKey, Words> = {
  xmas: {
    hook: 'Merry Christmas!',
    say: ['Ho ho ho!', 'Santa bola, khelo!'],
    falls: 'snow',
    wear: [94, 56, 'top'],
    cap: snowcap,
  },
  newyear: {
    hook: 'Happy New Year!',
    say: ['Naya saal mubarak!', 'Party karein?'],
    falls: 'confetti',
    wear: [60, 62, 'top'],
  },
  lohri: {
    hook: 'Lohri di lakh lakh vadhaiyan!',
    say: ['Sundar mundriye, ho!', 'Aag taapo, khelo!'],
    falls: 'spark',
    wear: [80, 56, 'top'],
  },
  sankranti: {
    hook: 'Happy Makar Sankranti!',
    say: ['Kai po che!', 'Patang uda ke khelo'],
    falls: null,
    wear: [66, 100, 'hand'],
  },
  republic: {
    hook: 'Happy Republic Day',
    say: ['Jai Hind!', 'Gantantra Diwas mubarak!'],
    falls: 'tricolour',
    wear: [54, 64, 'side'],
  },
  basant: {
    hook: 'Shubh Basant Panchami',
    say: ['Basant aa gaya!', 'Peela pehna, khelo!'],
    falls: 'petal',
    wear: [76, 66, 'ear'],
  },
  valentine: {
    hook: 'Happy Valentine’s Day',
    say: ['Saath mein khelo!', 'Tum aur main?'],
    falls: 'heart',
    wear: [100, 50, 'eyes'],
    pin: valentinePin,
  },
}

/** The look for the server's key; null for an ordinary day or a look this version does not know. */
export function festivalOf(key: string | null | undefined): Festival | null {
  if (!key || !Object.hasOwn(LOOKS, key)) return null
  const name = key as FestivalKey
  const { wear, cap, pin, ...words } = LOOKS[name]
  const worn = picture(`${name}-wear`) ?? ''
  return {
    key: name,
    ...words,
    wear: { url: worn, width: wear[0], height: wear[1], at: wear[2] },
    pin: pin ?? worn,
    cap: cap ?? null,
    scene: picture(`${name}-scene`) ?? '',
    string: picture(`${name}-string`) ?? '',
    hang: picture(`${name}-hang`),
  }
}
