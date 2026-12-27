import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { PlayNumbers } from '@/features/admin/components/PlayNumbers'
import { PlayShopPicker } from '@/features/admin/components/PlayShopPicker'
import { ShopPlaysView } from '@/features/admin/components/ShopPlaysView'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { PLAY_PERIODS, useAdminPlays, type PlayPeriod } from '@/features/admin/insights'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'

/** The wheel and the games of every shop: choose one, and see if they run and who won what. */
export function AdminPlaysPage() {
  usePageTitle('Spins & games')
  const [params, setParams] = useSearchParams()
  const shop = params.get('shop')
  const [picking, setPicking] = useState(false)
  const period = (PLAY_PERIODS.find((p) => p.value === params.get('period')) ?? PLAY_PERIODS[0]).value
  const { data, isError, isPlaceholderData, refetch } = useAdminPlays(period)

  /** Shop and days live in the address, so a reload or "back" keeps them. */
  function setParam(name: 'shop' | 'period', value: string, replace = false) {
    setParams(
      (old) => {
        const next = new URLSearchParams(old)
        next.set(name, value)
        return next
      },
      { replace },
    )
  }

  return (
    <div className="space-y-5">
      <header className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">Spins & games</h1>
          <p className="text-caption text-text-secondary">
            {data ? `On in ${data.totals.shopsOn} of ${data.totals.shops} shops` : 'Who played, and who won what'}
          </p>
        </div>
        <Select value={period} onValueChange={(v) => setParam('period', v as PlayPeriod, true)}>
          <SelectTrigger className="w-32 shrink-0 bg-surface font-semibold data-[size=default]:h-11" aria-label="Days to show">
            <SelectValue />
          </SelectTrigger>
          <SelectContent position="popper" align="end">
            {PLAY_PERIODS.map((p) => (
              <SelectItem key={p.value} value={p.value} className="min-h-11">
                {p.label}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      </header>

      {isError && !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading shops" />
        </div>
      ) : (
        <>
          <div className={cn('transition-opacity', isPlaceholderData && 'opacity-60')}>
            <h2 className="mb-1.5 text-caption font-semibold text-text-secondary">All shops together</h2>
            <PlayNumbers totals={data.totals} />
          </div>
          {!shop || picking ? (
            <PlayShopPicker
              shops={data.shops}
              current={shop}
              onApply={(next) => {
                setPicking(false)
                setParam('shop', next)
              }}
            />
          ) : (
            <ShopPlaysView key={shop} shop={shop} period={period} onChange={() => setPicking(true)} />
          )}
        </>
      )}
    </div>
  )
}
