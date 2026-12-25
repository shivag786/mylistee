import { Countdown } from '@/components/feedback/Countdown'
import { cn } from '@/utils/cn'

interface StandCardProps {
  name: string
  line: string
  /** The word on its button; empty = no button. */
  action: string
  /** When the game stops: its clock runs on the card. */
  endsAt?: string | null
  asleep?: boolean
  /** Told once, when its clock runs out. */
  onOver?: () => void
  /** Absent in the shop's preview: the button is only shown. */
  onPlay?: () => void
  className?: string
}

/** A game's start card in the shop window; the shop sees the same one before it starts the game. */
export function StandCard({ name, line, action, endsAt, asleep, onOver, onPlay, className }: StandCardProps) {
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
        <Countdown endsAt={endsAt} onOver={onOver} className="mt-1" />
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
