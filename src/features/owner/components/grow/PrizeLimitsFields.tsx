import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { limitsProblem, type PrizeLimits } from '@/features/owner/prizeTime'
import { ChoiceChips } from './ChoiceChips'

/** The quiet hours of an afternoon, to start from. */
const START_HOURS = { from: '15:00', to: '18:00' }

/** The hours of the day a prize can be won in. */
export function PrizeLimitsFields({
  value,
  onChange,
}: {
  value: PrizeLimits
  onChange: (value: PrizeLimits) => void
}) {
  const id = useId()
  const timed = value.from !== null || value.to !== null
  const problem = limitsProblem(value)
  return (
    <div className="space-y-4">
      <div className="space-y-2">
        <p className="text-caption font-semibold text-foreground">Which time of the day?</p>
        <ChoiceChips
          label="Time of the day"
          options={[
            { value: 'all', label: 'Shop open to close' },
            { value: 'hours', label: 'Set time' },
          ]}
          value={timed ? 'hours' : 'all'}
          onChange={(v) =>
            onChange({ ...value, ...(v === 'all' ? { from: null, to: null } : timed ? {} : START_HOURS) })
          }
        />
        {timed && (
          <>
            <div className="grid max-w-xs grid-cols-2 gap-3">
              {(['from', 'to'] as const).map((side) => (
                <div key={side} className="min-w-0 space-y-1">
                  <Label htmlFor={`${id}${side}`}>{side === 'from' ? 'From' : 'To'}</Label>
                  <Input
                    id={`${id}${side}`}
                    type="time"
                    className="h-12 min-w-0 px-3 text-caption font-semibold"
                    value={value[side] ?? ''}
                    onChange={(e) => onChange({ ...value, [side]: e.target.value })}
                  />
                </div>
              ))}
            </div>
            <p className="text-small text-text-secondary">
              Tip: pick the hours when your shop is quiet.
            </p>
          </>
        )}
      </div>
      {problem && (
        <p role="alert" className="text-caption font-medium text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
