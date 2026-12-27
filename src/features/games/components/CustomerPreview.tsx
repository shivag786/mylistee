import { PrizeTicket, type Ticket } from '@/features/wallet/components/PrizeTicket'
import type { PlayTimes } from '@/features/owner/prizeTime'
import { hoursLine } from '../gameLooks'
import { StandCard } from './StandCard'

/** What a customer sees of a game: its start card with the clock and, once won, the prize. */
export function CustomerPreview({
  name,
  line,
  action,
  times,
  prize,
}: {
  name: string
  line: string
  action: string
  times: PlayTimes
  prize?: Ticket | null
}) {
  return (
    <section aria-label="What customers see" className="space-y-2">
      <h2 className="text-body font-bold text-foreground">What customers see</h2>
      <div className="grid gap-3 rounded-card bg-stage p-3 sm:grid-cols-2 sm:items-center sm:p-4">
        <div className="space-y-1.5">
          <p className="text-small font-semibold text-front-cream">On your shop page</p>
          <div className="front-window rounded-2xl p-4">
            <StandCard
              name={name}
              line={line}
              hours={hoursLine(times.hours?.from, times.hours?.to)}
              action={times.openNow ? action : ''}
              endsAt={times.closesAt}
              opensAt={times.opensAt}
            />
          </div>
        </div>
        {prize && (
          <div className="space-y-1.5">
            <p className="text-small font-semibold text-front-cream">When they win</p>
            <PrizeTicket prize={prize} />
          </div>
        )}
      </div>
    </section>
  )
}
