import { Countdown } from '@/components/feedback/Countdown'
import { cn } from '@/utils/cn'
import { prizeWords, savedOn, type PrizePrices } from '../prizeSaving'
import { PrizeValue } from './PrizeValue'

export interface Ticket extends PrizePrices {
  title: string
  rewardValue?: string | null
  code?: string
  wonAt?: string | null
  expiresAt: string | null
}

/** A prize just won: what it was, what it costs now, and the clock it runs on. */
export function PrizeTicket({ prize, className }: { prize: Ticket; className?: string }) {
  const priced = savedOn(prize) !== null
  const big = prizeWords(prize)
  return (
    <div className={cn('rounded-2xl bg-surface px-4 py-3 text-center text-foreground', className)}>
      {priced ? (
        <>
          <p className="line-clamp-2 break-words text-caption font-bold leading-tight">{prize.title}</p>
          <PrizeValue prize={prize} className="mt-1 justify-center" />
        </>
      ) : (
        <>
          <p className="line-clamp-2 break-words text-heading font-extrabold leading-tight text-primary">{big}</p>
          {big !== prize.title && (
            <p className="line-clamp-2 text-caption font-bold">{prize.title}</p>
          )}
        </>
      )}
      <Countdown endsAt={prize.expiresAt} startedAt={prize.wonAt} className="mt-2" />
      {prize.code && (
        <p className="mt-2 border-t-2 border-dashed border-border pt-2 text-small font-semibold">
          PIN for the counter{' '}
          <b className="whitespace-nowrap text-body-lg font-extrabold tracking-widest">{prize.code}</b>
        </p>
      )}
    </div>
  )
}
