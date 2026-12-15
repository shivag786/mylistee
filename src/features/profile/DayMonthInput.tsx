/**
 * Birthday / anniversary: day and month only, no year. Stored as a date with
 * the year 2000 (a leap year, so 29 Feb works); reminders match day + month.
 */
import { useEffect, useState } from 'react'
import { cn } from '@/utils/cn'

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
const DAYS_IN = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
const select = 'h-10 min-w-0 rounded-lg border border-border bg-surface px-2 text-body text-foreground'

function parts(value: string): { day: string; month: string } {
  const m = /^\d{4}-(\d{2})-(\d{2})$/.exec(value)
  return m ? { month: String(Number(m[1])), day: String(Number(m[2])) } : { day: '', month: '' }
}

export function DayMonthInput({
  id,
  value,
  onChange,
  label,
}: {
  id: string
  value: string
  onChange: (value: string) => void
  label: string
}) {
  const [day, setDay] = useState(parts(value).day)
  const [month, setMonth] = useState(parts(value).month)

  useEffect(() => {
    const p = parts(value)
    if (value || (day && month)) {
      setDay(p.day)
      setMonth(p.month)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value])

  function set(nextDay: string, nextMonth: string) {
    const max = nextMonth ? DAYS_IN[Number(nextMonth) - 1] : 31
    const d = nextDay && Number(nextDay) > max ? String(max) : nextDay
    setDay(d)
    setMonth(nextMonth)
    if (d && nextMonth) {
      // Same day and month as before: keep the saved value as it is.
      const p = parts(value)
      if (p.day === d && p.month === nextMonth) return
      onChange(`2000-${nextMonth.padStart(2, '0')}-${d.padStart(2, '0')}`)
    } else if (!d && !nextMonth) {
      onChange('')
    }
  }

  const max = month ? DAYS_IN[Number(month) - 1] : 31
  return (
    <div className="flex gap-1.5" role="group" aria-label={label}>
      <select id={id} value={day} onChange={(e) => set(e.target.value, month)} aria-label={`${label} day`} className={cn(select, 'w-[4.5rem]')}>
        <option value="">Day</option>
        {Array.from({ length: max }, (_, i) => String(i + 1)).map((d) => (
          <option key={d} value={d}>{d}</option>
        ))}
      </select>
      <select value={month} onChange={(e) => set(day, e.target.value)} aria-label={`${label} month`} className={cn(select, 'flex-1')}>
        <option value="">Month</option>
        {MONTHS.map((m, i) => (
          <option key={m} value={String(i + 1)}>{m}</option>
        ))}
      </select>
    </div>
  )
}
