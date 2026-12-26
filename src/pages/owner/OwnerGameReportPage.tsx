import { Link, Navigate, useParams } from 'react-router-dom'
import { ChartColumn } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { GamePageFrame } from '@/features/games/components/GamePageFrame'
import { knownGame } from '@/features/games/gameLooks'
import type { AnyGame, GamePage } from '@/features/games/types'
import { ClaimByCode } from '@/features/owner/components/ClaimByCode'
import { CustomerOffersList } from '@/features/owner/components/CustomerOffersList'

/** One game's report: how many played and won, what was won, and who. Setting it up is OwnerGamePage. */
export function OwnerGameReportPage() {
  const { game } = useParams<{ game: string }>()
  const known = knownGame(game)
  if (!known) return <Navigate to={ROUTES.owner.dashboard} replace />
  return <Report key={known} game={known} />
}

function Report({ game }: { game: AnyGame }) {
  return (
    <GamePageFrame game={game} report>
      {(data) => (
        <>
          <ClaimByCode />
          <Numbers page={data} />
          {data.run && <PrizesWon run={data.run} />}
          <CustomerOffersList
            game={game}
            heading={<h2 className="text-body-lg font-bold text-foreground">Who won</h2>}
            action={
              <Link
                to={ROUTES.owner.customerOffers}
                className="flex min-h-11 items-center gap-1.5 rounded-button border-2 border-primary bg-surface px-4 text-caption font-bold text-primary outline-none hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
              >
                <ChartColumn className="size-4" aria-hidden /> Report
              </Link>
            }
          />
        </>
      )}
    </GamePageFrame>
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

function PrizesWon({ run }: { run: NonNullable<GamePage['run']> }) {
  return (
    <section className="space-y-3" aria-label="Prizes now">
      <h2 className="text-body-lg font-bold text-foreground">Prizes now</h2>
      <Card padding="none">
        <ul className="divide-y divide-border">
          {run.prizes.map((p) => (
            <li key={p.id} className="flex items-center gap-3 px-4 py-3">
              <span className="line-clamp-2 min-w-0 flex-1 text-body font-bold leading-tight text-foreground">
                {p.name}
              </span>
              <span className="shrink-0 text-caption text-text-secondary">
                Won <b className="text-foreground">{p.won}</b> · used{' '}
                <b className="text-foreground">{p.used}</b>
              </span>
            </li>
          ))}
        </ul>
      </Card>
    </section>
  )
}
