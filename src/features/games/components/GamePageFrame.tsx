import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ArrowLeft, ChartColumn, SlidersHorizontal } from 'lucide-react'
import { Countdown } from '@/components/feedback/Countdown'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { Badge } from '@/components/ui/badge'
import { ROUTES } from '@/constants/routes'
import { untilLabel } from '@/features/owner/components/grow/growTime'
import { useDashboard } from '@/features/owner/hooks/useOwner'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'
import { momentText } from '@/utils/timeLeft'
import { GAME_TABS } from '../gameLooks'
import type { AnyGame, GamePage } from '../types'
import { useOwnerGame } from '../useOwnerGames'
import { GamePicture } from './GamePicture'

interface GamePageFrameProps {
  game: AnyGame
  /** Page of the winners. */
  page?: number
  /** The report, not the setup: the tabs and the button lead to the other one. */
  report?: boolean
  children: (data: GamePage) => ReactNode
}

/** The top both pages of a game share: back, the games, its state, and the way to its other page. */
export function GamePageFrame({ game, page = 1, report = false, children }: GamePageFrameProps) {
  const { data, isLoading, isError, refetch } = useOwnerGame(game, page)
  // Every shop has the wheel; the other games only some, and then the dashboard shows them.
  const zone = Boolean(useDashboard().data?.games)
  usePageTitle(data ? `${data.name}${report ? ' report' : ''}` : 'Games')
  const setup = zone ? ROUTES.owner.game(game) : `${ROUTES.owner.growSales}?tab=spin`
  const Icon = report ? SlidersHorizontal : ChartColumn

  return (
    <div className="mx-auto max-w-4xl space-y-5">
      <div className="flex items-center gap-2">
        <Link
          to={report ? setup : ROUTES.owner.dashboard}
          aria-label={report ? 'Back to prizes' : 'Back to dashboard'}
          className="grid size-11 shrink-0 place-items-center rounded-full border border-border bg-surface text-foreground"
        >
          <ArrowLeft className="size-5" aria-hidden />
        </Link>
        {zone && (
          <nav aria-label="Games" className="min-w-0 flex-1 sm:max-w-lg">
            <ul className="grid grid-cols-4 gap-1 rounded-card bg-surface-muted p-1">
              {GAME_TABS.map((g) => (
                <li key={g.game}>
                  <Link
                    to={report ? ROUTES.owner.gameReport(g.game) : ROUTES.owner.game(g.game)}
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
        )}
      </div>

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
              'flex items-center gap-3 rounded-card p-3 sm:gap-4 sm:p-4',
              game === 'spin' ? 'bg-stage text-white' : 'bg-gold-soft text-gold-foreground',
            )}
          >
            <GamePicture game={game} className="size-20 shrink-0 sm:size-24" />
            <div className="min-w-0 flex-1">
              <h1 className="text-body-lg font-extrabold leading-tight sm:text-title">
                {data.name}
                {report && ' report'}
              </h1>
              <p className="text-caption font-semibold opacity-80">
                {data.level
                  ? `Level ${data.level} · ${data.goal} layers to win`
                  : 'One free spin a day'}
              </p>
              <Badge tone={data.running ? 'success' : 'neutral'} className="mt-1.5">
                {data.running ? `ON · ${data.endsAt ? untilLabel(data.endsAt) : 'Every day'}` : data.run ? `Starts ${momentText(data.run.startsAt)}` : 'OFF'}
              </Badge>
              {data.running && (
                <Countdown
                  endsAt={data.times.opensAt ?? data.times.closesAt}
                  opens={data.times.opensAt !== null}
                  className="mt-1.5 text-caption"
                />
              )}
            </div>
            <Link
              to={report ? setup : ROUTES.owner.gameReport(game)}
              className="flex min-h-11 shrink-0 items-center gap-1.5 rounded-button bg-surface px-3 text-caption font-bold text-foreground shadow-soft outline-none focus-visible:ring-2 focus-visible:ring-primary sm:px-4"
            >
              <Icon className="size-4" aria-hidden />
              {report ? 'Prizes' : 'Report'}
            </Link>
          </header>
          {children(data)}
        </motion.div>
      )}
    </div>
  )
}
