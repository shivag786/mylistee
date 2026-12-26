import { useState, type ReactNode } from 'react'
import { TicketCheck } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Skeleton } from '@/components/feedback/Skeleton'
import { NewerOlder } from '@/components/navigation/NewerOlder'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import type { AnyGame } from '@/features/games/types'
import { cn } from '@/utils/cn'
import { useCustomerOffers } from '../hooks/useRedemption'
import type { CustomerOffer, OfferPeriod, OfferTab } from '../services/redemptionService'
import { CustomerOfferCard } from './CustomerOfferCard'
import { FilterChip } from './FilterChip'
import { TakeOfferDialog } from './TakeOfferDialog'

const PERIODS: { key: Exclude<OfferPeriod, 'open'>; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: 'week', label: 'Last 7 days' },
  { key: 'custom', label: 'Pick dates' },
]

const EMPTY: Record<OfferTab, { title: string; description: string }> = {
  waiting: { title: 'Nothing waiting', description: 'Offers customers win come here. Tick them off when you give them.' },
  taken: { title: 'No offer taken on these days', description: 'Offers you mark as taken come here.' },
}

const niceDay = (day: string) =>
  new Date(`${day}T00:00:00`).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

interface CustomerOffersListProps {
  /** Only what was won in this game. */
  game?: AnyGame
  heading: ReactNode
  /** Beside the heading. */
  action?: ReactNode
}

/** Offers customers got from the shop, newest first: not taken yet, and taken. Opens on today. */
export function CustomerOffersList({ game, heading, action }: CustomerOffersListProps) {
  const [tab, setTab] = useState<OfferTab>('waiting')
  const [period, setPeriod] = useState<OfferPeriod>('today')
  const [picking, setPicking] = useState(false)
  const [draft, setDraft] = useState({ from: '', to: '' })
  const [days, setDays] = useState({ from: '', to: '' })
  const [page, setPage] = useState(1)
  const [giving, setGiving] = useState<CustomerOffer | null>(null)

  const list = useCustomerOffers({ tab, period, page, ...(game && { game }), ...(period === 'custom' && days) })
  const data = list.data
  const wrongDays = draft.from !== '' && draft.to !== '' && draft.from > draft.to

  function show(next: OfferPeriod) {
    setPicking(false)
    setPeriod(next)
    setPage(1)
    if (next === 'open') setTab('waiting')
  }

  function openDates() {
    // Start from the days on screen.
    setDraft({ from: data?.from ?? data?.today ?? '', to: data?.to ?? data?.today ?? '' })
    setPicking(true)
  }

  const label = (text: string, n: number | undefined) => (
    <>
      {text}
      {n !== undefined && <span className="ml-1.5 tabular-nums opacity-70">{n}</span>}
    </>
  )

  return (
    <section className="space-y-4" aria-label="Customer offers">
      <header>
        <div className="flex items-center justify-between gap-3">
          {heading}
          {action}
        </div>
        <p className="text-caption text-text-secondary">
          {period === 'open'
            ? 'All offers that still work'
            : data?.from && data.to
              ? data.from === data.to
                ? niceDay(data.from)
                : `${niceDay(data.from)} – ${niceDay(data.to)}`
              : 'Who got an offer, and who has taken it'}
        </p>
      </header>

      <div className="space-y-3">
        <div className="flex flex-wrap gap-2" role="group" aria-label="Days">
          {PERIODS.map((p) => (
            <FilterChip
              key={p.key}
              active={picking ? p.key === 'custom' : period === p.key}
              onClick={() => (p.key === 'custom' ? openDates() : show(p.key))}
            >
              {p.label}
            </FilterChip>
          ))}
          {period === 'open' && !picking && (
            <FilterChip active onClick={() => show('open')}>
              Still working
            </FilterChip>
          )}
        </div>

        {(picking || period === 'custom') && (
          <Card padding="sm">
            <form
              className="grid grid-cols-1 items-end gap-3 min-[440px]:grid-cols-2 sm:flex"
              onSubmit={(e) => {
                e.preventDefault()
                setDays(draft)
                show('custom')
              }}
            >
              {(['from', 'to'] as const).map((end) => (
                <div key={end} className="min-w-0 space-y-1.5 sm:w-44">
                  <Label htmlFor={`offers-${end}`}>{end === 'from' ? 'From' : 'To'}</Label>
                  <Input
                    id={`offers-${end}`}
                    type="date"
                    required
                    value={draft[end]}
                    max={data?.today}
                    aria-invalid={wrongDays}
                    onChange={(e) => setDraft({ ...draft, [end]: e.target.value })}
                  />
                </div>
              ))}
              <Button type="submit" className="min-[440px]:col-span-2" disabled={!draft.from || !draft.to || wrongDays}>
                Apply
              </Button>
              {wrongDays && (
                <p className="min-[440px]:col-span-2 text-small text-destructive sm:self-center" role="alert">
                  “To” must be after “From”.
                </p>
              )}
            </form>
          </Card>
        )}

        <SegmentedControl<OfferTab>
          ariaLabel="Offers"
          className="flex w-full sm:inline-flex sm:w-auto [&>button]:min-h-11 [&>button]:whitespace-nowrap [&>button]:flex-1"
          value={tab}
          onChange={(next) => {
            setTab(next)
            setPage(1)
            // "Still working" has nothing that was taken.
            if (period === 'open') setPeriod('today')
          }}
          options={[
            { value: 'waiting', label: label('Not taken', data?.counts.waiting) },
            { value: 'taken', label: label('Taken', data?.counts.taken) },
          ]}
        />

        {tab === 'waiting' && data !== undefined && data.stillOpen > 0 && (
          <button
            type="button"
            onClick={() => show('open')}
            className="flex min-h-11 w-full items-center gap-2 rounded-xl bg-warning-soft px-3 py-2 text-left text-caption text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="flex-1">
              <b>{data.stillOpen}</b> {data.stillOpen === 1 ? 'offer' : 'offers'} from other days still{' '}
              {data.stillOpen === 1 ? 'works' : 'work'}
            </span>
            <span className="font-bold text-primary">See</span>
          </button>
        )}
      </div>

      {list.isError && !data ? (
        <ErrorState onRetry={() => void list.refetch()} />
      ) : !data ? (
        <div className={cn('grid grid-cols-1 gap-3 sm:grid-cols-2', !game && '2xl:grid-cols-3')}>
          {Array.from({ length: 6 }, (_, i) => (
            <Skeleton key={i} className="h-48 rounded-card" />
          ))}
        </div>
      ) : data.offers.length === 0 ? (
        <EmptyState icon={<TicketCheck className="size-7" aria-hidden />} {...EMPTY[tab]} />
      ) : (
        <ul
          className={cn('grid grid-cols-1 gap-3 transition-opacity sm:grid-cols-2', !game && '2xl:grid-cols-3', list.isPlaceholderData && 'opacity-60')}
        >
          {data.offers.map((offer) => (
            <CustomerOfferCard key={offer.id} offer={offer} onTake={() => setGiving(offer)} />
          ))}
        </ul>
      )}
      {data && data.page.last > 1 && <NewerOlder current={data.page.current} last={data.page.last} onPage={setPage} />}

      <TakeOfferDialog offer={giving} onClose={() => setGiving(null)} />
    </section>
  )
}
