import { Flame } from 'lucide-react'
import { Countdown } from '@/components/feedback/Countdown'
import type { PrizesLeft } from '@/features/businesses/publicTypes'
import { cn } from '@/utils/cn'

interface StandCardProps {
  name: string
  line: string
  /** "Every day 9 AM to 9 PM": the shop's hours. */
  hours?: string | null
  /** The word on its button; empty = no button. */
  action: string
  /** When the game stops: its clock runs on the card. */
  endsAt?: string | null
  /** When it opens, while it waits: the clock runs to that instead. */
  opensAt?: string | null
  /** How many prizes can still be won today. */
  left?: PrizesLeft | null
  asleep?: boolean
  /** Told once, when its clock runs out. */
  onOver?: () => void
  /** Absent in the shop's preview: the button is only shown. */
  onPlay?: () => void
  className?: string
}

/** "Only 3 left today"; where others have no count, only the counted ones are told of. */
const leftText = ({ count, all }: PrizesLeft) =>
  all ? `Only ${count} left today` : `${count} limited left today`

/** A game's start card in the shop window; the shop sees the same one before it starts the game. */
export function StandCard({ name, line, hours, action, endsAt, opensAt, left, asleep, onOver, onPlay, className }: StandCardProps) {
  const button = cn(
    'grid min-h-12 shrink-0 place-items-center rounded-xl px-4 text-body font-extrabold outline-none transition-[transform,box-shadow] focus-visible:ring-2 focus-visible:ring-front-deep',
    asleep
      ? 'bg-front-sand text-front-deep'
      : 'bg-front-main text-white shadow-[0_4px_0_var(--front-main-edge)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--front-main-edge)]',
  )
  return (
    <div
      className={cn(
        'flex items-center gap-2.5 rounded-2xl bg-front-cream py-2 pl-3.5 pr-2 text-front-deep',
        className,
      )}
    >
      <div className={cn('min-w-0 flex-1', !action && 'self-center py-1.5 text-center')}>
        <h3 className="text-body-lg font-extrabold leading-tight">{name}</h3>
        <p className="text-small leading-tight">{line}</p>
        {hours && <p className="text-small font-semibold leading-tight">{hours}</p>}
        {left && left.count > 0 && (
          <p className="mt-1 inline-flex items-center gap-1 rounded-full bg-gold px-2 py-0.5 text-small font-extrabold text-gold-foreground">
            <Flame className="size-[1.1em] shrink-0" aria-hidden />
            {leftText(left)}
          </p>
        )}
        <Countdown
          endsAt={opensAt ?? endsAt}
          opens={Boolean(opensAt)}
          onOver={onOver}
          className="mt-1"
        />
      </div>
      {action &&
        (onPlay ? (
          <button type="button" onClick={onPlay} aria-label={`${name}: ${action}`} className={button}>
            {action}
          </button>
        ) : (
          <span aria-hidden className={button}>
            {action}
          </span>
        ))}
    </div>
  )
}
