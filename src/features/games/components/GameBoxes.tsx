import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Countdown } from '@/components/feedback/Countdown'
import { Badge } from '@/components/ui/badge'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { untilLabel } from '@/features/owner/components/grow/growTime'
import { playDays } from '@/features/owner/prizeTime'
import { cn } from '@/utils/cn'
import { momentText } from '@/utils/timeLeft'
import type { GameBox } from '../types'
import { GamePicture } from './GamePicture'

const ACTION =
  'grid min-h-11 min-w-0 flex-1 place-items-center rounded-button px-1 text-center text-caption font-bold outline-none focus-visible:ring-2 focus-visible:ring-primary'

/** The four games, first on the dashboard: which are on, who won, and a tap to start one. */
export function GameBoxes({ games }: { games: GameBox[] }) {
  const reduce = useReducedMotion()
  const on = games.filter((g) => g.running).length
  return (
    <section aria-label="Games for your customers" className="space-y-3">
      <div>
        <h2 className="text-body-lg font-bold text-foreground">Games for your customers</h2>
        <p className="text-caption text-text-secondary">
          {on > 0
            ? `${on} of ${games.length} on. Customers play on your shop page and win your prizes.`
            : 'Give a small discount as a prize. Customers play, win and come back to use it.'}
        </p>
      </div>
      <ul className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {games.map((g, i) => (
          <motion.li
            key={g.game}
            initial={reduce ? false : { opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: i * 0.05 }}
          >
            <Card
              padding="none"
              className={cn(
                'flex h-full flex-col overflow-hidden',
                g.running && 'ring-2 ring-success',
              )}
            >
              <Link
                to={ROUTES.owner.game(g.game)}
                className="flex flex-1 flex-col outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary"
              >
                <div
                  className={cn(
                    'relative grid h-32 place-items-center sm:h-40',
                    g.game === 'spin' ? 'bg-stage' : 'bg-gold-soft',
                  )}
                >
                  <GamePicture game={g.game} className="size-28 sm:size-36" />
                  <Badge tone={g.running ? 'success' : 'neutral'} className="absolute left-2 top-2">
                    {g.running ? 'ON' : g.run ? 'SOON' : 'OFF'}
                  </Badge>
                </div>
                <div className="p-3 pb-2 sm:p-4 sm:pb-2">
                  <p className="text-small text-text-secondary">
                    {g.level ? `Level ${g.level}` : 'One spin a day'}
                  </p>
                  <h3 className="text-body font-extrabold leading-tight text-foreground">
                    {g.name}
                  </h3>
                  <p className="mt-1 text-small text-text-secondary">
                    {g.people > 0
                      ? `${g.people} ${g.people === 1 ? 'customer' : 'customers'} won`
                      : g.running
                        ? 'No winner yet'
                        : g.run
                          ? `Starts ${momentText(g.run.startsAt)}`
                          : 'Not started'}
                  </p>
                  {g.running && (
                    <>
                      <Countdown
                        endsAt={g.times.opensAt ?? g.times.closesAt}
                        opens={g.times.opensAt !== null}
                        className="mt-1 text-foreground"
                      />
                      <p className="text-small text-text-secondary">
                        {g.endsAt ? untilLabel(g.endsAt) : playDays(g.times)}
                      </p>
                    </>
                  )}
                </div>
              </Link>
              <div className="flex gap-2 p-3 pt-0 sm:p-4 sm:pt-0">
                <Link
                  to={ROUTES.owner.game(g.game)}
                  className={cn(
                    ACTION,
                    g.running || g.run
                      ? 'border border-border-strong text-foreground'
                      : 'bg-primary text-primary-foreground',
                  )}
                >
                  {g.running || g.run ? 'Prizes' : 'Start'}
                </Link>
                {(g.running || g.players > 0) && (
                  <Link
                    to={ROUTES.owner.gameReport(g.game)}
                    aria-label={`${g.name} report`}
                    className={cn(ACTION, 'border border-border-strong text-foreground')}
                  >
                    Report
                  </Link>
                )}
              </div>
            </Card>
          </motion.li>
        ))}
      </ul>
    </section>
  )
}
