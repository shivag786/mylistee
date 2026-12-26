import { motion, useReducedMotion } from 'framer-motion'
import { Clock } from 'lucide-react'
import { useTimeLeft } from '@/hooks/useTimeLeft'
import { cn } from '@/utils/cn'

interface CountdownProps {
  endsAt: string | null | undefined
  /** It counts to an opening, not to an end. */
  opens?: boolean
  /** When it began: then a bar shrinks under the clock. */
  startedAt?: string | null
  /** Told once, when the clock runs out on screen. */
  onOver?: () => void
  className?: string
}

/** "Ends in 05h 42m 14s" (or "Opens in"), running. In its last hour it turns yellow and pulses. */
export function Countdown({ endsAt, opens, startedAt, onOver, className }: CountdownProps) {
  const reduce = useReducedMotion()
  const left = useTimeLeft(endsAt, onOver)
  if (!left || !endsAt) return null
  const whole = startedAt ? new Date(endsAt).getTime() - new Date(startedAt).getTime() : 0

  return (
    // A clock that is read out every second would talk over everything else.
    <div role="timer" aria-live="off" className={cn('text-small', className)}>
      <motion.p
        animate={left.hurry && !reduce ? { scale: [1, 1.05, 1] } : { scale: 1 }}
        transition={left.hurry && !reduce ? { duration: 1, repeat: Infinity } : { duration: 0 }}
        className={cn(
          'inline-flex max-w-full items-center gap-1 whitespace-nowrap font-bold tabular-nums',
          left.hurry && 'rounded-full bg-gold px-2 py-0.5 text-gold-foreground',
        )}
      >
        <Clock className="size-[1.1em] shrink-0" aria-hidden />
        {left.over ? (opens ? 'Open now' : 'Time is over') : `${opens ? 'Opens' : 'Ends'} in ${left.text}`}
      </motion.p>
      {whole > 0 && (
        <span aria-hidden className="mt-1.5 block h-1.5 overflow-hidden rounded-full bg-foreground/10">
          <motion.span
            initial={false}
            animate={{ scaleX: Math.min(1, Math.max(0, left.ms / whole)) }}
            transition={{ duration: reduce ? 0 : 0.9, ease: 'linear' }}
            className={cn('block h-full origin-left rounded-full', left.hurry ? 'bg-gold' : 'bg-primary')}
          />
        </span>
      )}
    </div>
  )
}
