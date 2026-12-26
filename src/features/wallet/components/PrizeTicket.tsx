import { Countdown } from '@/components/feedback/Countdown'
import { cn } from '@/utils/cn'
import { prizeWords, savedOn, type PrizePrices } from '../prizeSaving'
import { PrizeValue } from './PrizeValue'

/** Words longer than this are set smaller, so the whole offer can be read. */
const LONG = 24

export interface Ticket extends PrizePrices {
  title: string
  rewardValue?: string | null
  code?: string
  wonAt?: string | null
  expiresAt: string | null
}

interface PrizeTicketProps {
  prize: Ticket
  /** Only the prize, large, torn off like a real ticket: for the moment it is won. */
  hero?: boolean
  className?: string
}

/** A prize just won: what it was, what it costs now, and the clock it runs on. */
export function PrizeTicket({ prize, hero = false, className }: PrizeTicketProps) {
  const priced = savedOn(prize) !== null
  const big = prizeWords(prize)
  return (
    <div className={cn(
        'rounded-2xl bg-surface px-4 text-center text-foreground',
        hero ? 'border-t-8 border-gold py-5' : 'py-3',
        className,
      )}>
      {priced ? (
        <>
          <p
            className={cn(
              'break-words font-bold leading-tight',
              hero ? 'text-body-lg' : 'text-caption',
            )}
          >
            {prize.title}
          </p>
          <PrizeValue prize={prize} className={cn('justify-center', hero ? 'mt-3' : 'mt-1')} />
        </>
      ) : (
        <>
          <p
            className={cn(
              'break-words font-extrabold leading-tight text-primary',
              big.length > LONG ? 'text-title' : 'text-heading',
            )}
          >
            {big}
          </p>
          {big !== prize.title && (
            <p className="break-words text-caption font-bold">{prize.title}</p>
          )}
        </>
      )}
      <Countdown
        endsAt={prize.expiresAt}
        startedAt={hero ? null : prize.wonAt}
        className={hero ? 'mt-4 border-t-2 border-dashed border-border pt-3 text-caption' : 'mt-2'}
      />
      {prize.code && !hero && (
        <p className="mt-2 border-t-2 border-dashed border-border pt-2 text-small font-semibold">
          PIN for the counter{' '}
          <b className="whitespace-nowrap text-body-lg font-extrabold tracking-widest">{prize.code}</b>
        </p>
      )}
    </div>
  )
}
