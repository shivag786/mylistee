import { Link } from 'react-router-dom'
import { ArrowRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { GamePicture } from '@/features/games/components/GamePicture'
import type { PlayTotals } from '../types'
import { PlayNumbers } from './PlayNumbers'

/** Spins and games on the dashboard: how many, and the way to who won what. */
export function PlaysBox({ totals }: { totals: PlayTotals }) {
  return (
    <Link
      to={ROUTES.admin.plays}
      className="block rounded-card outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
    >
      <Card interactive elevation="soft" className="space-y-3 max-sm:p-3.5" padding="md">
        <div className="flex items-center gap-3">
          <GamePicture game="spin" className="size-14 shrink-0" />
          <div className="min-w-0 flex-1">
            <h2 className="text-body-lg font-bold leading-tight text-foreground">Spins & games</h2>
            <p className="text-caption text-text-secondary">
              On in {totals.shopsOn} of {totals.shops} shops
            </p>
          </div>
          <span className="flex shrink-0 items-center gap-1 text-caption font-bold text-primary underline underline-offset-4">
            Who won <ArrowRight className="size-4" aria-hidden />
          </span>
        </div>
        <PlayNumbers totals={totals} showToday />
      </Card>
    </Link>
  )
}
