/**
 * Times for the Grow page. Combos and offers run for some hours from now, or
 * till a picked time. Spin prizes run for one day.
 */
export type RunFor = '2' | '4' | '24' | 'custom'
export type SpinDay = 'today' | 'tomorrow'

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

/** A <input type="datetime-local"> value. */
export function localMinute(d: Date): string {
  const p = (n: number) => String(n).padStart(2, '0')
  return `${ymd(d)}T${p(d.getHours())}:${p(d.getMinutes())}`
}

/** When it ends, or null while the picked time is missing or already past. */
export function endTime(choice: RunFor, custom: string, now = new Date()): Date | null {
  if (choice !== 'custom') return new Date(now.getTime() + Number(choice) * 3_600_000)
  const end = new Date(custom)
  return end.getTime() > now.getTime() ? end : null
}

export const hoursFromNow = (hours: number) => new Date(Date.now() + hours * 3_600_000).toISOString()

/** The date of a spin day. */
export const spinDate = (day: SpinDay) => dayFromToday(day === 'today' ? 0 : 1)

/** "Till tonight" / "Till 25 Dec" for a whole day, "Till 6:30 pm today" for an hour. */
export function untilLabel(endsAt: string | null | undefined): string {
  if (!endsAt) return 'No end date'
  const day = endsAt.length === 10 ? endsAt : ymd(new Date(endsAt))
  if (endsAt.length > 10 && !localMinute(new Date(endsAt)).endsWith('T23:59')) {
    const end = new Date(endsAt)
    const time = end.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
    if (day === dayFromToday(0)) return `Till ${time} today`
    if (day === dayFromToday(1)) return `Till ${time} tomorrow`
    return `Till ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`
  }
  if (day === dayFromToday(0)) return 'Till tonight'
  if (day === dayFromToday(1)) return 'Till tomorrow night'
  const d = new Date(`${day}T00:00:00`)
  return `Till ${d.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}

/** The same inside a sentence: "till 6:30 pm today". */
export const tillLabel = (endsAt: string) => untilLabel(endsAt).replace('Till', 'till')

/** An idea's words with its new price or percentage ("₹149" → "₹139"), as the server saves them. */
export function withNumber(text: string, from: number, to: number): string {
  if (!(to > 0) || from === to) return text
  return text.replace(new RegExp(`₹\\s?${from}(?![\\d.])`, 'g'), `₹${to}`).replace(new RegExp(`(?<![\\d.])${from}\\s?%`, 'g'), `${to}%`)
}

export const rupees = (n: number | null | undefined) =>
  `₹${Math.round(Number(n ?? 0)).toLocaleString('en-IN')}`
