import { Gamepad2 } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { GameBoxes } from '@/features/games/components/GameBoxes'
import { useDashboard } from '@/features/owner/hooks/useOwner'
import { usePageTitle } from '@/hooks/usePageTitle'

/** The shop's games on a page of their own, the same boxes as on Home. */
export function OwnerGamesPage() {
  usePageTitle('Games')
  const { data, isLoading, isError, refetch } = useDashboard()
  if (isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading games" />
      </div>
    )
  }
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />
  if (!data.games) {
    return <EmptyState icon={<Gamepad2 className="size-7" />} title="No games for your shop yet" description="Start a combo or an offer from Grow to bring customers in." />
  }
  return <GameBoxes games={data.games} heading="h1" />
}
