/** Real clocks: how long something still works, and when it stopped. */

const HOUR = 3_600_000
const DAY = 24 * HOUR
/** From here on the clock hurries. */
export const LAST_HOUR = HOUR

const two = (n: number) => String(n).padStart(2, '0')

export interface ClockPart {
  value: string
  unit: 'd' | 'h' | 'm' | 's'
}

/** What a clock shows: days and hours while days are left, then h m s, in the last hour m s. */
export function clockParts(ms: number): ClockPart[] {
  const s = Math.max(0, Math.floor(ms / 1000))
  const [d, h, m, sec] = [
    Math.floor(s / 86_400),
    Math.floor(s / 3600) % 24,
    Math.floor(s / 60) % 60,
    s % 60,
  ]
  if (ms >= DAY)
    return [
      { value: String(d), unit: 'd' },
      { value: two(h), unit: 'h' },
    ]
  return [
    ...(h > 0 ? [{ value: two(h), unit: 'h' as const }] : []),
    { value: two(m), unit: 'm' },
    { value: two(sec), unit: 's' },
  ]
}

/** "2d 05h" while days are left, then "05h 42m 14s", in the last hour "42m 14s". */
export const clockText = (ms: number): string =>
  clockParts(ms)
    .map((p) => p.value + p.unit)
    .join(' ')

/** How often a clock with this much left has to move. */
export const tickEvery = (ms: number) => (ms > DAY + HOUR ? 60_000 : 1000)

/** "at 4:00 pm", "tomorrow at 9:00 am", "on 28 Dec at 9:00 am"; without the time at midnight. */
export function whenText(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const next = new Date(now)
  next.setDate(now.getDate() + 1)
  const day =
    at.toDateString() === now.toDateString()
      ? ''
      : at.toDateString() === next.toDateString()
        ? 'tomorrow'
        : `on ${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
  if (at.getHours() === 0 && at.getMinutes() === 0 && day) return day
  const time = at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
  return `${day} at ${time}`.trim()
}

/** "7:00 pm" today, "24 Dec, 7:00 pm" on another day. */
export function momentText(iso: string, now = new Date()): string {
  const at = new Date(iso)
  const time = at.toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true })
  return at.toDateString() === now.toDateString()
    ? time
    : `${at.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}, ${time}`
}
