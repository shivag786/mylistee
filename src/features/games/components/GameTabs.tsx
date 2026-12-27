import { motion, useReducedMotion } from 'framer-motion'
import { Check, Moon } from 'lucide-react'
import { cn } from '@/utils/cn'
import { GAME_TABS } from '../gameLooks'
import type { AnyGame } from '../types'

export interface GameTab {
  key: AnyGame
  name: string
  /** Won: a tick. Sleeping: a moon. */
  mark?: 'won' | 'asleep' | null
}

/** Each game drawn small, in the colours of its food. */
const ICONS: Record<AnyGame, { d: string; className: string }[]> = {
  spin: [
    { d: 'M2 18a16 16 0 1 0 32 0a16 16 0 1 0-32 0', className: 'fill-front-gold' },
    { d: 'M5 18a13 13 0 1 0 26 0a13 13 0 1 0-26 0', className: 'fill-white' },
    { d: 'M18 18V5a13 13 0 0 1 13 13ZM18 18V31A13 13 0 0 1 5 18Z', className: 'fill-front-main' },
    { d: 'M14 18a4 4 0 1 0 8 0a4 4 0 1 0-8 0', className: 'fill-front-gold' },
  ],
  burger: [
    { d: 'M4 16Q4 5 18 5T32 16ZM5 27H31Q31 32 26 32H10Q5 32 5 27Z', className: 'fill-[#e3a552]' },
    { d: 'M3 17H33V20H3Z', className: 'fill-[#7db859]' },
    { d: 'M4 21H32V26H4Z', className: 'fill-[#6a3b28]' },
  ],
  icecream: [
    { d: 'M8 17A10 10 0 0 1 28 17Q28 20 25 20H11Q8 20 8 17Z', className: 'fill-[#f29c95]' },
    { d: 'M10 20H26L18 35Z', className: 'fill-[#e3a552]' },
    { d: 'M15 5a3 3 0 1 0 6 0a3 3 0 1 0-6 0', className: 'fill-front-gold' },
  ],
  cake: [
    { d: 'M5 20H31V30Q31 33 28 33H8Q5 33 5 30Z', className: 'fill-[#b9774f]' },
    {
      d: 'M4 17Q4 14 7 14H29Q32 14 32 17V22Q28 26 25 22Q21 27 18 22Q14 27 11 22Q7 26 4 22Z',
      className: 'fill-[#fff6e3]',
    },
    { d: 'M16.500 7H19.500V14H16.500Z', className: 'fill-[#8fd3be]' },
    { d: 'M18 0Q21 4 18 6Q15 4 18 0Z', className: 'fill-front-gold' },
  ],
}

const SAYS = { won: ', won', asleep: ', sleeping' }

/** What runs at this shop, all in one tray under the stage. */
export function GameTabs({
  tabs,
  value,
  onChange,
  className,
}: {
  tabs: GameTab[]
  value: AnyGame
  onChange: (game: AnyGame) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  return (
    <div
      role="group"
      aria-label="Choose a game"
      className={cn('grid auto-cols-fr grid-flow-col rounded-[20px] bg-front-deep p-1', className)}
    >
      {tabs.map((t) => {
        const on = t.key === value
        return (
          <button
            key={t.key}
            type="button"
            aria-pressed={on}
            aria-label={`${t.name}${t.mark ? SAYS[t.mark] : ''}`}
            onClick={() => onChange(t.key)}
            className={cn(
              'relative h-18 min-w-0 rounded-2xl text-caption font-semibold transition-colors focus-visible:outline-3 focus-visible:-outline-offset-2 focus-visible:outline-front-gold',
              on ? 'text-front-deep' : 'text-white',
            )}
          >
            {on && (
              <motion.span
                layoutId="game-tab"
                aria-hidden
                transition={
                  reduce ? { duration: 0 } : { type: 'spring', stiffness: 420, damping: 30 }
                }
                className="absolute inset-0 rounded-2xl bg-front-cream"
              />
            )}
            <span className="relative flex flex-col items-center gap-0.5">
              <svg viewBox="0 0 36 36" className="size-9" aria-hidden>
                {ICONS[t.key].map((p) => (
                  <path key={p.d} d={p.d} className={p.className} />
                ))}
              </svg>
              <span className="whitespace-nowrap leading-tight">
                {GAME_TABS.find((g) => g.game === t.key)?.label}
              </span>
            </span>
            {t.mark && (
              <span
                aria-hidden
                className={cn(
                  'absolute right-[calc(50%-34px)] top-1 grid size-5 place-items-center rounded-full border-2',
                  t.mark === 'won'
                    ? 'border-white bg-front-main text-white'
                    : 'border-front-gold bg-front-deep text-front-gold',
                )}
              >
                {t.mark === 'won' ? (
                  <Check className="size-3" strokeWidth={4} />
                ) : (
                  <Moon className="size-2.5 fill-current" />
                )}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
