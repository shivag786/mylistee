import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { useOffDay } from '@/features/owner/hooks/useGrow'
import { WEEK, playDays, type PlayTimes } from '@/features/owner/prizeTime'
import { ChoiceChips } from './ChoiceChips'
import { FoldCard } from './FoldCard'

const NONE = ''

/**
 * What a shop sets once and leaves: when customers can play (its own hours, and
 * the one day it rests; the wheel and all games share it), then what the page
 * adds. It comes last on the page, under the prizes.
 */
export function PlaySettings({ times, children }: { times: PlayTimes; children?: ReactNode }) {
  const save = useOffDay()
  const offDay = save.isPending ? save.variables : times.offDay
  return (
    <FoldCard title="Settings" hint={playDays({ hours: times.hours, offDay })}>
      <p className="text-caption text-text-secondary">
        {times.hours ? (
          'Opens and closes with your shop, every day, until you stop it.'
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
      {children}
    </FoldCard>
  )
}
