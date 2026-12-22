import { Clock } from 'lucide-react'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Input } from '@/components/ui/input'
import { dayFromToday, untilDate, untilLabel, type UntilChoice } from './growTime'

interface UntilPickerProps {
  choice: UntilChoice
  date: string
  onChange: (choice: UntilChoice, date: string) => void
  /** For a11y labels when several pickers are on screen. */
  name: string
}

/** How long it runs: 24 hours (default), 48 hours or till a picked date. */
export function UntilPicker({ choice, date, onChange, name }: UntilPickerProps) {
  return (
    <div className="space-y-2 border-t border-dashed border-border pt-3">
      <p className="inline-flex items-center gap-1.5 text-caption font-semibold text-foreground">
        <Clock className="size-4 text-text-secondary" aria-hidden />
        {untilLabel(untilDate(choice, date))}
      </p>
      <SegmentedControl<UntilChoice>
        size="sm"
        ariaLabel={`How long ${name} runs`}
        options={[
          { value: 'today', label: '24 hours' },
          { value: 'tomorrow', label: '48 hours' },
          { value: 'date', label: 'Pick date' },
        ]}
        value={choice}
        onChange={(c) => onChange(c, date)}
      />
      {choice === 'date' && (
        <label className="flex items-center justify-between gap-3 text-caption font-medium text-text-secondary">
          Last day
          <Input
            type="date"
            className="h-10 w-auto"
            value={date}
            min={dayFromToday(0)}
            max={dayFromToday(90)}
            onChange={(e) => onChange('date', e.target.value || date)}
          />
        </label>
      )}
    </div>
  )
}
