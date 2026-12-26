import type { PlayTotals } from '../types'

/** All shops together: played, played today, prizes won and taken. */
export function PlayNumbers({ totals }: { totals: PlayTotals }) {
  const numbers = [
    { label: 'Played', value: totals.plays },
    { label: 'Today', value: totals.playsToday },
    { label: 'Prizes won', value: totals.won },
    { label: 'Taken', value: totals.taken },
  ]
  return (
    <dl className="grid grid-cols-4 gap-2 rounded-xl bg-surface-muted p-3 text-center">
      {numbers.map((n) => (
        <div key={n.label} className="flex min-w-0 flex-col-reverse justify-end">
          <dt className="text-small leading-tight text-text-secondary">{n.label}</dt>
          <dd className="text-body-lg font-extrabold tabular-nums text-foreground">{n.value.toLocaleString('en-IN')}</dd>
        </div>
      ))}
    </dl>
  )
}
