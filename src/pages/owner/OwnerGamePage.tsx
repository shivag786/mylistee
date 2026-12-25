import { useState } from 'react'
import { Link, Navigate, useParams } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, CircleStop, MessageCircle } from 'lucide-react'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { GamePicture } from '@/features/games/components/GamePicture'
import { GameSetupForm } from '@/features/games/components/GameSetupForm'
import { GameWinners } from '@/features/games/components/GameWinners'
import type { AnyGame, GameKey, GamePage } from '@/features/games/types'
import { useOwnerGame, useOwnerGameActions } from '@/features/games/useOwnerGames'
import { SpinTab } from '@/features/owner/components/grow/SpinTab'
import { untilLabel } from '@/features/owner/components/grow/growTime'
import { useGrow } from '@/features/owner/hooks/useGrow'
import { formatRupees } from '@/features/wallet/coinMoney'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'

const GAMES: { game: AnyGame; label: string }[] = [
  { game: 'spin', label: 'Spin' },
  { game: 'burger', label: 'Burger' },
  { game: 'icecream', label: 'Ice cream' },
  { game: 'cake', label: 'Cake' },
]

/** One game of the shop, the wheel or a tower: is it on, its prizes, how many won and who. */
export function OwnerGamePage() {
  const { game } = useParams<{ game: string }>()
  const known = GAMES.find((g) => g.game === game)
  if (!known) return <Navigate to={ROUTES.owner.dashboard} replace />
  return <OneGame key={known.game} game={known.game} />
}

function OneGame({ game }: { game: AnyGame }) {
  const [at, setAt] = useState(1)
  const { data, isLoading, isError, refetch } = useOwnerGame(game, at)
  usePageTitle(data?.name ?? 'Games')

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <nav aria-label="Games" className="flex items-center gap-2">
        <Link
          to={ROUTES.owner.dashboard}
          aria-label="Back to dashboard"
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        <ul className="grid min-w-0 flex-1 grid-cols-4 gap-1 rounded-card bg-surface-muted p-1 sm:max-w-lg">
          {GAMES.map((g) => (
            <li key={g.game}>
              <Link
                to={ROUTES.owner.game(g.game)}
                replace
                aria-current={g.game === game ? 'page' : undefined}
                className={cn(
                  'grid min-h-10 place-items-center rounded-button px-1 text-center text-small font-bold leading-tight sm:text-caption',
                  g.game === game
                    ? 'bg-surface text-foreground shadow-soft'
                    : 'text-text-secondary',
                )}
              >
                {g.label}
              </Link>
            </li>
          ))}
        </ul>
      </nav>

      {isLoading ? (
        <div className="flex min-h-[50dvh] items-center justify-center">
          <Spinner size={32} label="Loading the game" />
        </div>
      ) : isError || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <motion.div
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.2 }}
          className="space-y-6"
        >
          <header
            className={cn(
              'flex items-center gap-4 rounded-card p-4',
              game === 'spin' ? 'bg-stage text-white' : 'bg-gold-soft text-gold-foreground',
            )}
          >
            <GamePicture game={game} className="size-24 shrink-0 sm:size-32" />
            <div className="min-w-0">
              <p className="text-caption font-semibold opacity-80">
                {data.level
                  ? `Level ${data.level} · ${data.goal} layers to win`
                  : 'One free spin a day'}
              </p>
              <h1 className="text-title font-extrabold leading-tight sm:text-heading">
                {data.name}
              </h1>
              <Badge tone={data.running ? 'success' : 'neutral'} className="mt-1.5">
                {data.running ? `ON${data.run ? ` · ${untilLabel(data.run.endsAt)}` : ''}` : 'OFF'}
              </Badge>
            </div>
          </header>

          {/* A game never played shows its setup first, not four zeros. */}
          {(data.running || data.players > 0) && <Numbers page={data} />}

          {game === 'spin' ? null : data.running && data.run ? (
            <Running page={data} />
          ) : (
            <GameSetupForm key={data.last?.id ?? 'new'} page={data} />
          )}
          {/* Off: setting it up comes first. On: who won does. */}
          {game === 'spin' && !data.running && <SpinSetup />}
          <GameWinners page={data} onPage={setAt} />
          {game === 'spin' && data.running && <SpinSetup />}
        </motion.div>
      )}
    </div>
  )
}

function Numbers({ page }: { page: GamePage }) {
  const numbers: [string, number][] = [
    [page.game === 'spin' ? 'Customers played' : 'Times played', page.players],
    ['Customers won', page.people],
    ['Prizes won', page.won],
    ['Prizes used', page.used],
  ]
  return (
    <dl className="grid grid-cols-2 gap-2 sm:grid-cols-4 sm:gap-3">
      {numbers.map(([label, n]) => (
        <Card key={label} padding="sm" className="flex flex-col-reverse text-center sm:p-5">
          <dt className="text-caption text-text-secondary">{label}</dt>
          <dd className="text-title font-extrabold tabular-nums text-foreground">
            {n.toLocaleString('en-IN')}
          </dd>
        </Card>
      ))}
    </dl>
  )
}

/** The game is on: each prize with how often it was won and used, and a stop. */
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
        {run.prizes.map((p) => (
          <li
            key={p.id}
            className="flex items-center gap-3 rounded-2xl border border-border px-3 py-2.5"
          >
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 text-body font-bold leading-tight text-foreground">
                {p.name}
              </span>
              <span className="text-caption text-text-secondary">
                Won {p.won}, used {p.used}
              </span>
            </span>
            <span className="shrink-0 text-right text-caption text-text-secondary">
              <s>{formatRupees(p.normalPrice)}</s>{' '}
              <b className="text-body text-foreground">{formatRupees(p.price)}</b>
            </span>
          </li>
        ))}
      </ul>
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
  return <SpinTab spin={data.spin} numbers={false} />
}
