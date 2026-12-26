import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { CircleStop, MessageCircle } from 'lucide-react'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { CustomerPreview } from '@/features/games/components/CustomerPreview'
import { GamePageFrame } from '@/features/games/components/GamePageFrame'
import { GameSetupForm } from '@/features/games/components/GameSetupForm'
import { knownGame, prizeLine } from '@/features/games/gameLooks'
import type { GameKey, GamePage } from '@/features/games/types'
import { useOwnerGameActions } from '@/features/games/useOwnerGames'
import { limitsLabel } from '@/features/owner/prizeTime'
import { KeepOnCard } from '@/features/owner/components/grow/KeepOnCard'
import { PlayTimesCard } from '@/features/owner/components/grow/PlayTimesCard'
import { SpinTab } from '@/features/owner/components/grow/SpinTab'
import { useGrow } from '@/features/owner/hooks/useGrow'
import { formatRupees } from '@/features/wallet/coinMoney'
import { momentText } from '@/utils/timeLeft'

/** Setting up one game of the shop, the wheel or a tower. Who played and won is OwnerGameReportPage. */
export function OwnerGamePage() {
  const { game } = useParams<{ game: string }>()
  const known = knownGame(game)
  if (!known) return <Navigate to={ROUTES.owner.dashboard} replace />
  return (
    <GamePageFrame key={known} game={known}>
      {(data) =>
        known === 'spin' ? (
          <SpinSetup />
        ) : data.run ? (
          <Running page={data} />
        ) : (
          <GameSetupForm key={data.last?.id ?? 'new'} page={data} />
        )
      }
    </GamePageFrame>
  )
}

/** The game is on, or set for later: its prizes and a stop. */
function Running({ page }: { page: GamePage }) {
  const { stop } = useOwnerGameActions(page.game as GameKey)
  const [asking, setAsking] = useState(false)
  const run = page.run!
  const big = run.prizes.filter((p) => p.at === null)
  const shown = Math.min(run.show, big.length)
  return (
    <div className="space-y-4">
      {run.endsAt && <KeepOnCard game={page.game} endsAt={run.endsAt} />}
      <PlayTimesCard times={page.times} />
      <Card padding="md" className="space-y-4">
        <div>
          <h2 className="text-body-lg font-bold text-foreground">
            {page.running ? 'Prizes now' : `Starts ${momentText(run.startsAt)}`}
          </h2>
          <p className="text-caption text-text-secondary">
            {shown > 1 ? `A winner sees ${shown} and takes 1.` : 'A winner gets 1 prize.'} One a day
            for each customer.
          </p>
        </div>
        <ul className="space-y-2">
          {run.prizes.map((p) => (
            <li
              key={p.id}
              className="flex items-center gap-3 rounded-2xl border border-border px-3 py-2.5"
            >
              <span className="min-w-0 flex-1 break-words text-body font-bold leading-tight text-foreground">
                {p.name}
                <span className="block text-small font-semibold text-text-secondary">
                  {[
                    p.at === null ? `${page.goal} layers` : `${p.at} layers, even after losing`,
                    limitsLabel(p),
                    p.leftToday !== null && `${p.leftToday} left today`,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </span>
              </span>
              <span className="shrink-0 text-right text-caption text-text-secondary">
                <s>{formatRupees(p.normalPrice)}</s>{' '}
                <b className="text-body text-foreground">{formatRupees(p.price)}</b>
              </span>
            </li>
          ))}
        </ul>
        <CustomerPreview
          name={page.name}
          line={prizeLine(shown, run.prizes.find((p) => p.at !== null)?.at)}
          action="Play"
          times={page.times}
          prize={
            run.prizes[0] && {
              title: run.prizes[0].name,
              normalPrice: run.prizes[0].normalPrice,
              payPrice: run.prizes[0].price,
              expiresAt: page.choices.prizeUntil,
            }
          }
        />
        {run.message && (
          <p className="flex items-center gap-2 text-caption text-text-secondary">
            <MessageCircle className="size-4 text-success" aria-hidden /> Winners get a WhatsApp
            message to play again
          </p>
        )}
        <Button
          variant="danger"
          size="md"
          leftIcon={<CircleStop className="size-4" />}
          onClick={() => setAsking(true)}
        >
          Stop the game
        </Button>
        <ConfirmationDialog
          open={asking}
          onOpenChange={setAsking}
          title={`Stop ${page.name}?`}
          description="It leaves your shop page right away. Prizes already won still work."
          confirmLabel="Stop it"
          destructive
          isLoading={stop.isPending}
          onConfirm={() => stop.mutate(undefined, { onSettled: () => setAsking(false) })}
        />
      </Card>
    </div>
  )
}

/** The wheel keeps its own prizes, the same as on the Grow page. */
function SpinSetup() {
  const { data, isLoading, isError, refetch } = useGrow()
  if (isLoading) return <Spinner size={28} label="Loading prizes" />
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />
  return <SpinTab spin={data.spin} />
}
