import { cn } from '@/utils/cn'
import type { FallingBit, Festival } from '../festivals'

const BITS = 26
const RISES: FallingBit[] = ['spark', 'heart']
/** Colours each bit comes in, in turn. */
const INK: Record<FallingBit, string[]> = {
  snow: ['#fff'],
  confetti: ['#ffc93c', '#ff5a8a', '#6fe0d8', '#fff'],
  spark: ['#ffd45e'],
  petal: ['#ffd21f', '#ffb01f'],
  tricolour: ['#ff9933', '#fff', '#3fae55'],
  heart: ['#ffb3c6', '#fff'],
}
const SHAPE: Record<FallingBit, string> = {
  snow: 'M1 7a5 5 0 1 0 10 0a5 5 0 1 0-10 0z',
  confetti: 'M2 1h7v11H2z',
  spark: 'M3 7a3 3 0 1 0 6 0a3 3 0 1 0-6 0z',
  petal: 'M6 0q8 7 0 13-8-6 0-13z',
  tricolour: 'M6 0q8 7 0 13-8-6 0-13z',
  heart:
    'M6 12C-2 6 .5 1 4 1.400 5.500 1.600 6 3 6 3.400 6 3 6.500 1.600 8 1.400 11.500 1 14 6 6 12z',
}

/** Behind the games on a festival: its scene, and what falls through it. */
export function FestivalScene({ festival }: { festival: Festival }) {
  const { falls } = festival
  return (
    <span aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden">
      <img
        src={festival.scene}
        alt=""
        loading="lazy"
        className="absolute bottom-0 left-1/2 h-full w-[max(100%,1000px)] max-w-none -translate-x-1/2 object-cover object-bottom"
      />
      {falls &&
        Array.from({ length: BITS }, (_, i) => (
          <svg
            key={i}
            viewBox="0 0 12 14"
            className={cn('front-fall h-3.5 w-3', RISES.includes(falls) && 'front-rise')}
            style={
              {
                left: `${(i * 37.3) % 100}%`,
                '--d': `${5 + (i % 5) * 1.3}s`,
                '--t': `${-((i * 1.7) % 9)}s`,
                '--z': 0.6 + (i % 4) * 0.25,
              } as React.CSSProperties
            }
          >
            <path d={SHAPE[falls]} fill={INK[falls][i % INK[falls].length]} />
          </svg>
        ))}
    </span>
  )
}
