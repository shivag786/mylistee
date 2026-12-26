import { Link } from 'react-router-dom'
import { Clock } from 'lucide-react'
import { Countdown } from '@/components/feedback/Countdown'
import { Card } from '@/components/ui/card'
import { ROUTES } from '@/constants/routes'
import { useOffDay } from '@/features/owner/hooks/useGrow'
import { WEEK, playDays, type PlayTimes } from '@/features/owner/prizeTime'
import { ChoiceChips } from './ChoiceChips'

const NONE = ''

/** When customers can play: the shop's own hours, day after day, and the one day it rests. The wheel and all games share it. */
export function PlayTimesCard({ times }: { times: PlayTimes }) {
  const save = useOffDay()
  const offDay = save.isPending ? save.variables : times.offDay
  return (
    <Card padding="sm" className="space-y-4 sm:p-5">
      <div className="flex items-start gap-3">
        <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <Clock className="size-6" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="text-body-lg font-bold leading-tight text-foreground">
            {playDays({ hours: times.hours, offDay })}
          </h2>
          <p className="text-caption text-text-secondary">
            {times.hours ? (
              'Opens and closes with your shop, by itself. Set it once, it runs until you stop it.'
            ) : (
              <>
                <Link
                  to={ROUTES.owner.settingsShop}
                  className="font-semibold text-primary hover:underline"
                >
                  Add your shop timings
                </Link>{' '}
                and it opens and closes with your shop.
              </>
            )}
          </p>
          <Countdown
            endsAt={times.opensAt ?? times.closesAt}
            opens={times.opensAt !== null}
            className="mt-1 text-caption text-foreground"
          />
        </div>
      </div>
      <div className="space-y-2">
        <p className="text-caption font-semibold text-foreground">
          Day off <span className="font-normal text-text-secondary">(spin and all games)</span>
        </p>
        <ChoiceChips
          label="Day off"
          options={[
            { value: NONE, label: 'None' },
            ...WEEK.map((d) => ({ value: String(d.day), label: d.short })),
          ]}
          value={offDay ? String(offDay) : NONE}
          onChange={(v) => !save.isPending && save.mutate(v === NONE ? null : Number(v))}
        />
      </div>
    </Card>
  )
}
