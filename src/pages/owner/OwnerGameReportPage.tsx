import { useState } from 'react'
import { Navigate, useParams } from 'react-router-dom'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { GamePageFrame } from '@/features/games/components/GamePageFrame'
import { GameWinners } from '@/features/games/components/GameWinners'
import { knownGame } from '@/features/games/gameLooks'
import type { AnyGame, GamePage } from '@/features/games/types'

/** One game's report: how many played and won, what was won, and who. Setting it up is OwnerGamePage. */
export function OwnerGameReportPage() {
  const { game } = useParams<{ game: string }>()
  const known = knownGame(game)
  if (!known) return <Navigate to={ROUTES.owner.dashboard} replace />
  return <Report key={known} game={known} />
}

function Report({ game }: { game: AnyGame }) {
  const [at, setAt] = useState(1)
  return (
    <GamePageFrame game={game} page={at} report>
      {(data) => (
        <>
          <Numbers page={data} />
          {data.run && <PrizesWon run={data.run} />}
          <GameWinners page={data} onPage={setAt} />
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
          {[...run.prizes, ...(run.safePrize ? [run.safePrize] : [])].map((p) => (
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
