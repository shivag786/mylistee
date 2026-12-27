import type { PublicOffer, SpinDraw } from '@/features/businesses/publicTypes'

/** Geometry and colours of the prize wheel, drawn in a 330 × 330 box. */
export const BOX = 330
export const CENTRE = BOX / 2
export const RADIUS = 144

/** A ring of fewer slices than this looks empty, so the prizes go round again. */
const MIN_SLICES = 6

const COLOURS = [
  { fill: '#F59E0B', ink: '#2A1600' },
  { fill: '#E23744', ink: '#FFFFFF' },
  { fill: '#7C3AED', ink: '#FFFFFF' },
  { fill: '#0A6EBD', ink: '#FFFFFF' },
  { fill: '#FACC15', ink: '#2A1600' },
  { fill: '#DB2777', ink: '#FFFFFF' },
  { fill: '#047857', ink: '#FFFFFF' },
  { fill: '#334155', ink: '#FFFFFF' },
]

/** A prize's colour: its slices on the wheel and its chip below share it. */
export function prizeColour(index: number, prizes: number) {
  // The last prize sits next to the first one: never the same colour twice in a row.
  const clash = index > 0 && index === prizes - 1 && index % COLOURS.length === 0
  return COLOURS[clash ? 3 : index % COLOURS.length]
}

export interface Slice {
  key: string
  /** Big word ("FREE", "₹50") and the rest under it ("COLD DRINK", "OFF"). */
  top: string
  bottom: string
  topSize: number
  bottomSize: number
  /** Degrees from the top to the middle of the slice. */
  middle: number
  path: string
  fill: string
  ink: string
  /** A gift is drawn instead of words: the box says what it is. */
  gift?: boolean
  /** Colour of that gift, to stand out on its slice. */
  box?: string
}

function point(angle: number): string {
  const t = (angle * Math.PI) / 180
  return `${(CENTRE + RADIUS * Math.sin(t)).toFixed(2)} ${(CENTRE - RADIUS * Math.cos(t)).toFixed(2)}`
}

/** Font size that keeps `text` inside a slice, `r` out from the centre. */
function fit(text: string, r: number, step: number, max: number): number {
  const room = 2 * r * Math.tan((Math.min(step, 90) * Math.PI) / 360) * 0.86
  return Math.max(6, Math.min(max, room / Math.max(1, text.length * 0.66)))
}

function shorten(text: string, max: number): string {
  return text.length > max ? `${text.slice(0, max - 1)}…` : text
}

type BoxSlice = 'gift' | 'again' | 'luck'
/** What each slice of the box wheel is: gifts (a locked box) and one "1 more spin", as rare as it comes. */
export const BOX_WHEEL: readonly BoxSlice[] = ['gift', 'again', 'gift', 'gift', 'gift', 'gift', 'gift', 'gift']
/** Where a shop has "better luck next time" on its wheel. */
const LUCK_SLICE = 5
/** The shop front's own colours, in turn; only "1 more spin" is gold. */
const BOX_COLOURS = [
  { fill: 'var(--front-main)', ink: '#FFFFFF', box: '#FFFFFF' },
  { fill: 'var(--front-cream)', ink: 'var(--front-deep)', box: 'var(--front-main)' },
  { fill: 'var(--front-deep)', ink: '#FFFFFF', box: '#FFFFFF' },
  { fill: 'var(--front-cream)', ink: 'var(--front-deep)', box: 'var(--front-main)' },
]
const AGAIN_COLOUR = { fill: 'var(--front-gold)', ink: 'var(--gold-foreground)' }

const boxKinds = (luck: boolean) => BOX_WHEEL.map((kind, i) => (luck && i === LUCK_SLICE ? 'luck' : kind))
const WORDS: Record<BoxSlice, [string, string]> = { gift: ['', ''], again: ['+1', 'SPIN'], luck: ['OOPS', 'BETTER LUCK'] }

function slicePath(i: number, step: number): string {
  return `M${CENTRE} ${CENTRE} L${point(i * step)} A${RADIUS} ${RADIUS} 0 0 1 ${point((i + 1) * step)} Z`
}

/** The wheel customers turn on the website: it does not give the prize away. */
export function boxSlices(luck = false): Slice[] {
  const step = 360 / BOX_WHEEL.length
  return boxKinds(luck).map((kind, i) => ({
    key: `${kind}-${i}`,
    top: WORDS[kind][0],
    bottom: WORDS[kind][1],
    topSize: fit(WORDS[kind][0], 108, step, 24),
    bottomSize: fit(WORDS[kind][1], 88, step, 13),
    middle: i * step + step / 2,
    path: slicePath(i, step),
    gift: kind === 'gift',
    ...(kind === 'again' ? AGAIN_COLOUR : BOX_COLOURS[i % BOX_COLOURS.length]),
  }))
}

/** A slice of that kind for the wheel to stop on. */
export function sliceFor(result: SpinDraw['result'], luck = false, random = Math.random()): number {
  const want = result === 'box' ? 'gift' : result
  const fits = boxKinds(luck || result === 'luck').flatMap((k, i) => (k === want ? [i] : []))
  return fits[Math.floor(random * fits.length)]
}

/**
 * Only prizes the shop really gives are on the wheel; a short list goes round
 * twice. Slice i is prize i for the first round, so a winning index lands right.
 */
export function wheelSlices(prizes: PublicOffer[]): Slice[] {
  if (prizes.length === 0) return []
  const count = prizes.length * Math.ceil(MIN_SLICES / prizes.length)
  const step = 360 / count
  return Array.from({ length: count }, (_, i) => {
    const prize = prizes[i % prizes.length]
    const [first = '', ...rest] = (prize.rewardValue || prize.title).trim().toUpperCase().split(/\s+/)
    const top = shorten(first, 9)
    const bottom = shorten(rest.join(' '), 12)
    return {
      key: `${prize.id}-${i}`,
      top,
      bottom,
      topSize: fit(top, 108, step, 24),
      bottomSize: fit(bottom, 88, step, 12),
      middle: i * step + step / 2,
      path: slicePath(i, step),
      ...prizeColour(i % prizes.length, prizes.length),
    }
  })
}
