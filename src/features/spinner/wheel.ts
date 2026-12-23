import type { PublicOffer } from '@/features/businesses/publicTypes'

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
      path: `M${CENTRE} ${CENTRE} L${point(i * step)} A${RADIUS} ${RADIUS} 0 0 1 ${point((i + 1) * step)} Z`,
      ...prizeColour(i % prizes.length, prizes.length),
    }
  })
}
