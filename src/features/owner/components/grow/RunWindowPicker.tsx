import { useId } from 'react'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { CUSTOM, customTimes, type RunWindow } from '@/features/owner/prizeTime'
import { ChoiceChips } from './ChoiceChips'
import { dayFromToday, localMinute } from './growTime'

/** How far ahead a start or an end can be. */
const MAX_DAYS = 100

/** How long it runs: a ready length, or the shop's own start and end with date and time. */
export function RunWindowPicker({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  /** Ready lengths; none = only the two times. */
  options: { value: string; label: string }[]
  value: RunWindow
  onChange: (value: RunWindow) => void
}) {
  const id = useId()
  const limits = { min: localMinute(new Date()), max: `${dayFromToday(MAX_DAYS)}T23:59` }
  return (
    <div className="space-y-3">
      {options.length > 0 && (
        <ChoiceChips
          label={label}
          options={[...options, { value: CUSTOM, label: 'Custom' }]}
          value={value.length}
          onChange={(length) => onChange({ ...value, length })}
        />
      )}
      {value.length === CUSTOM && (
        <>
          <div className="grid gap-3 min-[420px]:grid-cols-2 md:max-w-lg">
            {(['from', 'till'] as const).map((side) => (
              <div key={side} className="min-w-0 space-y-1">
                <Label htmlFor={`${id}${side}`}>{side === 'from' ? 'Starts' : 'Ends'}</Label>
                <Input
                  id={`${id}${side}`}
                  type="datetime-local"
                  className="h-12 min-w-0 px-3 text-caption font-semibold"
                  {...limits}
                  min={side === 'from' ? undefined : limits.min}
                  value={value[side]}
                  onChange={(e) => onChange({ ...value, [side]: e.target.value })}
                />
              </div>
            ))}
          </div>
          {!customTimes(value) && (
            <p role="alert" className="text-caption font-medium text-destructive">
              The end must be after the start, and later than now.
            </p>
          )}
        </>
      )}
    </div>
  )
}
