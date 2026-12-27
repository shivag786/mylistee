import type { PlayTotals } from '../types'

interface PlayNumbersProps {
  totals: PlayTotals
  /** Beside numbers from the first day: how many of them were played today. */
  showToday?: boolean
}

/** All shops together: played, prizes won and taken. */
export function PlayNumbers({ totals, showToday }: PlayNumbersProps) {
  const numbers = [
    { label: 'Played', value: totals.plays },
    ...(showToday ? [{ label: 'Today', value: totals.playsToday }] : []),
    { label: 'Prizes won', value: totals.won },
    { label: 'Taken', value: totals.taken },
  ]
  return (
    <dl className="grid auto-cols-fr grid-flow-col gap-2 rounded-xl bg-surface-muted p-3 text-center">
      {numbers.map((n) => (
        <div key={n.label} className="flex min-w-0 flex-col-reverse justify-end">
          <dt className="text-small leading-tight text-text-secondary">{n.label}</dt>
          <dd className="text-body-lg font-extrabold tabular-nums text-foreground">{n.value.toLocaleString('en-IN')}</dd>
        </div>
      ))}
    </dl>
  )
}
