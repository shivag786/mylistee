/**
 * Dates for the Grow page. Everything started here runs to the end of a day:
 * 24 hours = till tonight, 48 hours = till tomorrow night, or a picked date.
 */
export type UntilChoice = 'today' | 'tomorrow' | 'date'

/** YYYY-MM-DD for a local date. */
export function ymd(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}`
}

export function dayFromToday(days: number): string {
  const d = new Date()
  d.setDate(d.getDate() + days)
  return ymd(d)
}

/** The last day for a choice. */
export function untilDate(choice: UntilChoice, picked: string): string {
  if (choice === 'today') return dayFromToday(0)
  if (choice === 'tomorrow') return dayFromToday(1)
  return picked
}

/** "Till tonight" / "Till tomorrow night" / "Till 25 Dec" for an end time or date. */
export function untilLabel(endsAt: string | null | undefined): string {
  if (!endsAt) return 'No end date'
  const day = endsAt.length === 10 ? endsAt : ymd(new Date(endsAt))
  if (day === dayFromToday(0)) return 'Till tonight'
  if (day === dayFromToday(1)) return 'Till tomorrow night'
  const d = new Date(`${day}T00:00:00`)
  return `Till ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}

export const rupees = (n: number | null | undefined) =>
  `₹${Math.round(Number(n ?? 0)).toLocaleString('en-IN')}`
