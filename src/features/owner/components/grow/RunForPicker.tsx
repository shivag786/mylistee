import { Clock } from 'lucide-react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Input } from '@/components/ui/input'
import { dayFromToday, endTime, localMinute, untilLabel, type RunFor } from './growTime'

interface RunForPickerProps {
  choice: RunFor
  /** The picked end for "Custom", as a datetime-local value. */
  custom: string
  onChange: (choice: RunFor, custom: string) => void
  /** For a11y labels when several pickers are on screen. */
  name: string
}

/** How long it runs: 2, 4 or 24 hours from now, or till a picked time. */
export function RunForPicker({ choice, custom, onChange, name }: RunForPickerProps) {
  const end = endTime(choice, custom)
  return (
    <div className="space-y-2 border-t border-dashed border-border pt-3">
      <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-foreground">
        <Clock className="size-4 text-text-secondary" aria-hidden />
        {end ? untilLabel(end.toISOString()) : 'Pick a time later than now'}
      </p>
      <SegmentedControl<RunFor>
        size="sm"
        className="grid w-full grid-cols-4 [&>button]:px-1"
        ariaLabel={`How long ${name} runs`}
        options={[
          { value: '2', label: '2 hours' },
          { value: '4', label: '4 hours' },
          { value: '24', label: '24 hours' },
          { value: 'custom', label: 'Custom' },
        ]}
        value={choice}
        onChange={(c) => onChange(c, custom)}
      />
      {choice === 'custom' && (
        <label className="flex flex-wrap items-center justify-between gap-x-3 gap-y-1 text-caption font-medium text-text-secondary">
          Runs till
          <Input
            type="datetime-local"
            className="h-10 w-auto min-w-0"
            value={custom}
            min={localMinute(new Date())}
            max={`${dayFromToday(90)}T23:59`}
            onChange={(e) => onChange('custom', e.target.value)}
          />
        </label>
      )}
    </div>
  )
}
