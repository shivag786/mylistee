import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { limitsProblem, type PrizeLimits } from '@/features/owner/prizeTime'
import { ChoiceChips } from './ChoiceChips'

/** The quiet hours of an afternoon, to start from. */
const START_HOURS = { from: '15:00', to: '18:00' }
const COUNTS = [5, 10, 20]

/** The hours of the day a prize can be won in, and how many a day. */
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
            { value: 'all', label: 'All day' },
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
      <div className="space-y-2">
        <p className="text-caption font-semibold text-foreground">How many a day?</p>
        <ChoiceChips
          label="How many a day"
          options={[
            { value: '', label: 'No limit' },
            ...COUNTS.map((n) => ({ value: String(n), label: String(n) })),
          ]}
          value={value.perDay === null ? '' : String(value.perDay)}
          onChange={(v) => onChange({ ...value, perDay: v === '' ? null : Number(v) })}
        />
        <div className="flex items-center gap-2">
          <Label htmlFor={`${id}count`} className="shrink-0">
            Or type
          </Label>
          <Input
            id={`${id}count`}
            type="number"
            inputMode="numeric"
            min={1}
            max={1000}
            className="h-11 w-24 px-3 text-caption font-semibold"
            value={value.perDay ?? ''}
            onChange={(e) =>
              onChange({ ...value, perDay: e.target.value === '' ? null : Number(e.target.value) })
            }
          />
        </div>
        <p className="text-small text-text-secondary">
          {value.perDay === null
            ? 'With a number, customers see “Only 3 left today” and hurry.'
            : 'Customers see how many are left today. New ones come every day.'}
        </p>
      </div>
      {problem && (
        <p role="alert" className="text-caption font-medium text-destructive">
          {problem}
        </p>
      )}
    </div>
  )
}
