import { useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { PlayNumbers } from '@/features/admin/components/PlayNumbers'
import { PlayShopPicker } from '@/features/admin/components/PlayShopPicker'
import { ShopPlaysView } from '@/features/admin/components/ShopPlaysView'
import { useAdminPlays } from '@/features/admin/insights'
import { usePageTitle } from '@/hooks/usePageTitle'

/** The wheel and the games of every shop: choose one, and see if they run and who won what. */
export function AdminPlaysPage() {
  usePageTitle('Spins & games')
  const [params, setParams] = useSearchParams()
  const shop = params.get('shop')
  const [picking, setPicking] = useState(false)
  const { data, isError, refetch } = useAdminPlays()

  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-title font-bold text-foreground">Spins & games</h1>
        <p className="text-caption text-text-secondary">
          {data ? `On in ${data.totals.shopsOn} of ${data.totals.shops} shops` : 'Who played, and who won what'}
        </p>
      </header>

      {isError && !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : !data ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading shops" />
        </div>
      ) : (
        <>
          <div>
            <h2 className="mb-1.5 text-caption font-semibold text-text-secondary">All shops together</h2>
            <PlayNumbers totals={data.totals} />
          </div>
          {!shop || picking ? (
            <PlayShopPicker
              shops={data.shops}
              current={shop}
              onApply={(next) => {
                setPicking(false)
                setParams({ shop: next })
              }}
            />
          ) : (
            <ShopPlaysView key={shop} shop={shop} onChange={() => setPicking(true)} />
          )}
        </>
      )}
    </div>
  )
}
