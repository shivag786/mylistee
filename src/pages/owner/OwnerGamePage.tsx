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
import { SpinTab } from '@/features/owner/components/grow/SpinTab'
import { useGrow } from '@/features/owner/hooks/useGrow'
import { formatRupees } from '@/features/wallet/coinMoney'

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
        ) : data.running && data.run ? (
          <Running page={data} />
        ) : (
          <GameSetupForm key={data.last?.id ?? 'new'} page={data} />
        )
      }
    </GamePageFrame>
  )
}

/** The game is on: its prizes and a stop. */
function Running({ page }: { page: GamePage }) {
  const { stop } = useOwnerGameActions(page.game as GameKey)
  const [asking, setAsking] = useState(false)
  const run = page.run!
  return (
    <Card padding="md" className="space-y-4">
      <div>
        <h2 className="text-body-lg font-bold text-foreground">Prizes now</h2>
        <p className="text-caption text-text-secondary">
          {Math.min(run.show, run.prizes.length) === 1
            ? 'A winner gets 1 prize.'
            : `A winner sees ${Math.min(run.show, run.prizes.length)} and takes 1.`}
        </p>
      </div>
      <ul className="space-y-2">
        {[...run.prizes, ...(run.safePrize ? [run.safePrize] : [])].map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-3 rounded-2xl border border-border px-3 py-2.5"
          >
            <span className="line-clamp-2 min-w-0 flex-1 text-body font-bold leading-tight text-foreground">
              {p.name}
              {p.id === run.safePrize?.id && (
                <span className="block text-small font-semibold text-text-secondary">
                  At {run.safePrize.at} layers, even after losing
                </span>
              )}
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
        line={prizeLine(Math.min(run.show, run.prizes.length), run.safePrize?.at)}
        action="Play"
        endsAt={run.endsAt}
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
  )
}

/** The wheel keeps its own prizes, the same as on the Grow page. */
function SpinSetup() {
  const { data, isLoading, isError, refetch } = useGrow()
  if (isLoading) return <Spinner size={28} label="Loading prizes" />
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />
  return <SpinTab spin={data.spin} />
}
