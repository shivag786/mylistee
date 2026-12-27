import { useState } from 'react'
import { TicketCheck } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Skeleton } from '@/components/feedback/Skeleton'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { NewerOlder } from '@/components/navigation/NewerOlder'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Badge, type BadgeProps } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { GamePicture } from '@/features/games/components/GamePicture'
import type { AnyGame } from '@/features/games/types'
import { CustomerOfferCard } from '@/features/owner/components/CustomerOfferCard'
import { untilLabel } from '@/features/owner/components/grow/growTime'
import { cn } from '@/utils/cn'
import { momentText, whenText } from '@/utils/timeLeft'
import { useAdminShopPlays, type PlayPeriod, type PlayResult, type ShopGame } from '../insights'

const STATE: Record<ShopGame['state'], { label: string; tone: BadgeProps['tone'] }> = {
  on: { label: 'On now', tone: 'success' },
  later: { label: 'Starts later', tone: 'warning' },
  stopped: { label: 'Stopped', tone: 'danger' },
  never: { label: 'Never set', tone: 'neutral' },
}

const RESULTS: { value: PlayResult; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'waiting', label: 'Not taken' },
  { value: 'taken', label: 'Taken' },
]

interface ShopPlaysViewProps {
  shop: string
  period: PlayPeriod
  onChange: () => void
}

/** One shop: is each game on, how often it was played, and which customer won what. */
export function ShopPlaysView({ shop, period, onChange }: ShopPlaysViewProps) {
  const [game, setGame] = useState<AnyGame | undefined>()
  const [result, setResult] = useState<PlayResult>('all')
  // A page number belongs to its period: other days start at the first page.
  const [paged, setPaged] = useState({ period, page: 1 })
  const page = paged.period === period ? paged.page : 1
  const setPage = (next: number) => setPaged({ period, page: next })
  const { data, isError, isPlaceholderData, refetch } = useAdminShopPlays(shop, { period, game, result, page })

  if (isError && !data) return <ErrorState onRetry={() => void refetch()} />
  if (!data)
    return (
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {Array.from({ length: 4 }, (_, i) => (
          <Skeleton key={i} className="h-44 rounded-card" />
        ))}
      </div>
    )

  const only = data.games.find((g) => g.game === game)

  return (
    <div className="space-y-5">
      <Card padding="sm" className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h2 className="break-words text-body-lg font-bold leading-tight text-foreground">{data.shop.name}</h2>
          {data.shop.city && <p className="text-caption text-text-secondary">{data.shop.city}</p>}
        </div>
        <Button variant="outline" size="md" className="shrink-0" onClick={onChange}>
          Change
        </Button>
      </Card>

      <Stagger className={cn('grid grid-cols-2 gap-3 transition-opacity lg:grid-cols-4', isPlaceholderData && 'opacity-60')}>
        {data.games.map((g) => (
          <StaggerItem key={g.game} className="min-w-0">
            <GameTile
              game={g}
              active={g.game === game}
              onClick={() => {
                setGame(g.game === game ? undefined : g.game)
                setPage(1)
              }}
            />
          </StaggerItem>
        ))}
      </Stagger>

      <section className="space-y-3" aria-label="Winners">
        <div className="flex min-h-11 items-center justify-between gap-3">
          <h2 className="text-body-lg font-bold text-foreground">{only ? `Who won in ${only.name}` : 'Who won what'}</h2>
          {only && (
            <Button
              variant="ghost"
              size="sm"
              className="h-11 shrink-0"
              onClick={() => {
                setGame(undefined)
                setPage(1)
              }}
            >
              All games
            </Button>
          )}
        </div>
        <SegmentedControl<PlayResult>
          ariaLabel="Prizes"
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:min-h-11 [&>button]:flex-1 [&>button]:whitespace-nowrap max-sm:[&>button]:px-2"
          value={result}
          onChange={(next) => {
            setResult(next)
            setPage(1)
          }}
          options={RESULTS.map((r) => ({
            value: r.value,
            label: (
              <>
                {r.label} <span className="ml-1 tabular-nums opacity-70">{data.counts[r.value]}</span>
              </>
            ),
          }))}
        />
        {data.winners.length === 0 ? (
          <EmptyState
            icon={<TicketCheck className="size-7" aria-hidden />}
            title={period === 'all' ? 'Nobody here yet' : 'Nobody in these days'}
            description={period === 'all' ? 'Customers who win a prize come here.' : 'Choose other days above to see more.'}
          />
        ) : (
          <ul className={cn('grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2 2xl:grid-cols-3', isPlaceholderData && 'opacity-60')}>
            {data.winners.map((w) => (
              <CustomerOfferCard key={w.id} offer={w} badge={w.demo && <Badge tone="info">Demo number</Badge>} />
            ))}
          </ul>
        )}
        {data.page.last > 1 && <NewerOlder current={data.page.current} last={data.page.last} onPage={setPage} />}
      </section>
    </div>
  )
}

/** One game at this shop; a tap shows only its winners. */
function GameTile({ game: g, active, onClick }: { game: ShopGame; active: boolean; onClick: () => void }) {
  const state = STATE[g.state]
  const note =
    g.state === 'on'
      ? g.openNow
        ? untilLabel(g.endsAt)
        : 'Shop is closed now'
      : g.state === 'later' && g.startsAt
        ? `Starts ${whenText(g.startsAt)}`
        : g.lastPlayedAt
          ? `Last played ${momentText(g.lastPlayedAt)}`
          : 'Not played'

  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={onClick}
      className={cn(
        'flex h-full w-full flex-col items-center gap-1 rounded-card border-2 bg-surface p-3 text-center shadow-soft outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary',
        active ? 'border-primary' : 'border-transparent hover:border-border-strong',
      )}
    >
      <GamePicture game={g.game} className={cn('size-16', g.state !== 'on' && 'opacity-50 grayscale')} />
      <span className="text-body font-bold leading-tight text-foreground">{g.name}</span>
      <Badge tone={state.tone}>{state.label}</Badge>
      <span className="text-small leading-tight text-text-secondary">{note}</span>
      <span className="mt-auto grid w-full grid-cols-3 gap-1 border-t border-border pt-2">
        {[
          { label: 'Played', value: g.plays },
          { label: 'Won', value: g.won },
          { label: 'Taken', value: g.taken },
        ].map((n) => (
          <span key={n.label} className="min-w-0">
            <b className="block text-body font-extrabold tabular-nums text-foreground">{n.value}</b>
            <span className="block text-small text-text-secondary">{n.label}</span>
          </span>
        ))}
      </span>
    </button>
  )
}
