import type { ReactNode } from 'react'
import { Flame } from 'lucide-react'
import { BigClock } from '@/components/feedback/BigClock'
import type { PrizesLeft } from '@/features/businesses/publicTypes'
import { cn } from '@/utils/cn'

interface StandCardProps {
  name: string
  line: string
  /** "Open 9 AM to 9 PM": the shop's hours. */
  hours?: string | null
  /** The word on its button; empty = no button. */
  action: string
  /** When the game stops: its clock runs under the name. */
  endsAt?: string | null
  /** When it opens, while it waits: the clock runs to that instead. */
  opensAt?: string | null
  /** How many prizes can still be won today. */
  left?: PrizesLeft | null
  /** Told once, when its clock runs out. */
  onOver?: () => void
  /** Absent in the shop's preview: the button is only shown. */
  onPlay?: () => void
  /** A prize just won: it takes the clock's place. */
  won?: ReactNode
  /** A festival's greeting. Its drawing is behind, so the words get a dark ground. */
  greeting?: string
  /** The game itself; beside the words from a tablet up. */
  art?: ReactNode
  /** The other games. */
  tabs?: ReactNode
}

/** "Only 3 left today"; where others have no count, only the counted ones are told of. */
const leftText = ({ count, all }: PrizesLeft) =>
  all ? `Only ${count} left today` : `${count} limited left today`

/** One game on the stage of the shop window; the shop sees the same words before it starts the game. */
export function StandCard({
  name,
  line,
  hours,
  action,
  endsAt,
  opensAt,
  left,
  onOver,
  onPlay,
  won,
  greeting,
  art,
  tabs,
}: StandCardProps) {
  const button =
    'mt-3 grid min-h-13.5 w-full place-items-center rounded-2xl bg-gold px-4 text-subtitle font-extrabold text-gold-foreground shadow-[0_4px_0_var(--stage-gold-edge)] transition-[transform,box-shadow] active:translate-y-[3px] active:shadow-[0_1px_0_var(--stage-gold-edge)] focus-visible:outline-3 focus-visible:outline-white'
  return (
    <div
      className={cn(
        'grid text-center text-white',
        art && 'md:grid-cols-2 md:grid-rows-[1fr_1fr] md:gap-x-10 md:text-left lg:gap-x-16',
      )}
    >
      <div
        className={cn(
          'min-w-0',
          art && 'md:col-start-2 md:self-end',
          greeting &&
            'mx-auto w-fit max-w-full rounded-2xl bg-front-deep/85 px-4 py-2.5 md:mx-0 md:w-full md:px-5 md:py-4',
        )}
      >
        {greeting && <h2 className="text-body font-extrabold text-front-gold">{greeting}</h2>}
        <h3 className="text-[1.65rem] font-extrabold leading-tight md:text-heading">{name}</h3>
        <p aria-live="polite" className="text-caption leading-snug md:text-body">
          {line}
        </p>
        <div
          className={cn('mt-2 flex min-w-0 flex-col items-center gap-1.5', art && 'md:items-start')}
        >
          {won ?? <BigClock endsAt={opensAt ?? endsAt} opens={Boolean(opensAt)} onOver={onOver} />}
          {hours && <p className="text-small font-semibold">{hours}</p>}
          {left && left.count > 0 && (
            <p className="inline-flex items-center gap-1 rounded-full bg-gold px-2.5 py-0.5 text-small font-extrabold text-gold-foreground">
              <Flame className="size-[1.1em] shrink-0" aria-hidden />
              {leftText(left)}
            </p>
          )}
        </div>
      </div>
      {art && (
        <div className="min-w-0 md:col-start-1 md:row-span-2 md:row-start-1 md:self-center">
          {art}
        </div>
      )}
      {(action || tabs) && (
        <div className={cn('min-w-0', art && 'md:col-start-2')}>
          {action &&
            (onPlay ? (
              <button
                type="button"
                onClick={onPlay}
                aria-label={`${name}: ${action}`}
                className={button}
              >
                {action}
              </button>
            ) : (
              <span aria-hidden className={button}>
                {action}
              </span>
            ))}
          {tabs}
        </div>
      )}
    </div>
  )
}
