import { motion, useReducedMotion } from 'framer-motion'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { cn } from '@/utils/cn'
import { clockParts } from '@/utils/timeLeft'

interface BigClockProps {
  endsAt: string | null | undefined
  /** It counts to an opening, not to an end. */
  opens?: boolean
  /** Told once, when the clock runs out on screen. */
  onOver?: () => void
  className?: string
}

/** Countdown's big sister, for a dark stage: each number in its own box. In its last hour the boxes turn gold and pulse. */
export function BigClock({ endsAt, opens, onOver, className }: BigClockProps) {
  const reduce = useReducedMotion()
  const left = useTimeLeft(endsAt, onOver)
  if (!left) return null
  const hurry = left.hurry && !opens

  return (
    // A clock that is read out every second would talk over everything else.
    <div role="timer" aria-live="off" className={cn('flex items-center gap-2.5', className)}>
      <span className="whitespace-nowrap text-caption font-bold">
        {left.over
          ? opens
            ? 'Open now'
            : 'Time is over'
          : opens
            ? 'Opens in'
            : hurry
              ? 'Hurry! Ends in'
              : 'Ends in'}
      </span>
      {!left.over && (
        <motion.span
          animate={hurry && !reduce ? { scale: [1, 1.05, 1] } : { scale: 1 }}
          transition={hurry && !reduce ? { duration: 1, repeat: Infinity } : { duration: 0 }}
          className="flex gap-1.5"
        >
          {clockParts(left.ms).map((p) => (
            <span
              key={p.unit}
              className={cn(
                'flex min-w-12.5 items-baseline justify-center gap-0.5 rounded-[10px] px-1.5 py-1.5',
                hurry ? 'bg-gold text-gold-foreground' : 'bg-front-cream text-front-deep',
              )}
            >
              <b className="text-[1.45rem] font-extrabold leading-none tabular-nums">{p.value}</b>
              <span className="text-caption font-semibold leading-none">{p.unit}</span>
            </span>
          ))}
        </motion.span>
      )}
    </div>
  )
}
