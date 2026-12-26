import { formatClockTime } from '@/utils/format'
import { dayFromToday, localMinute, ymd } from './components/grow/growTime'
import type { Offer, OfferFormValues } from './types'

/**
 * When a prize can be won: the days it runs (ready lengths, or the shop's own
 * start and end), the hours of the day, and how many a day. The same for the
 * wheel and the games.
 */

/** A ready length by its key, or 'custom' with its own start and end (datetime-local values). */
export interface RunWindow {
  length: string
  from: string
  till: string
}

/** "HH:MM" from and to, both or none; null = all day. `perDay` null = no limit. */
export interface PrizeLimits {
  from: string | null
  to: string | null
  perDay: number | null
}

export const CUSTOM = 'custom'
export const NO_LIMITS: PrizeLimits = { from: null, to: null, perDay: null }

/** How long a wheel prize can run; the last day is counted from today. */
const SPIN_DAYS: Record<string, { label: string; words: string; first: number; last: number }> = {
  today: { label: 'Today', words: 'today', first: 0, last: 0 },
  tomorrow: { label: 'Tomorrow', words: 'tomorrow', first: 1, last: 1 },
  week: { label: '1 week', words: 'for 1 week', first: 0, last: 6 },
  month: { label: '1 month', words: 'for 1 month', first: 0, last: 29 },
}
export const SPIN_LENGTHS = Object.entries(SPIN_DAYS).map(([value, d]) => ({ value, label: d.label }))

/** Custom starts out as "from now, for a week". */
export function newWindow(length: string, now = new Date()): RunWindow {
  return { length, from: localMinute(now), till: localMinute(new Date(now.getTime() + 7 * 86_400_000)) }
}

/** The picked start and end, or null while they make no sense. A start in the past means now. */
export function customTimes(w: RunWindow, now = new Date()): { from: Date | null; till: Date } | null {
  const [from, till] = [new Date(w.from), new Date(w.till)]
  if (Number.isNaN(from.getTime()) || Number.isNaN(till.getTime())) return null
  if (till <= now || till <= from) return null
  return { from: from > now ? from : null, till }
}

/** "today", "for 1 week", "for the time you set". */
export const windowWords = (w: RunWindow) => SPIN_DAYS[w.length]?.words ?? 'for the time you set'

type WindowValues = Pick<OfferFormValues, 'startsAt' | 'endsAt' | 'liveFrom' | 'liveUntil'>

/** What the server saves for a wheel prize; null while a custom time is not right yet. */
export function windowValues(w: RunWindow, now = new Date()): WindowValues | null {
  const days = SPIN_DAYS[w.length]
  if (days)
    return { startsAt: dayFromToday(days.first), endsAt: dayFromToday(days.last), liveFrom: null, liveUntil: null }
  const times = customTimes(w, now)
  return (
    times && {
      startsAt: ymd(new Date(w.from)),
      endsAt: ymd(times.till),
      liveFrom: times.from?.toISOString() ?? null,
      liveUntil: times.till.toISOString(),
    }
  )
}

/** A saved prize's own start and end, to change them. */
export function windowOf(offer: Offer): RunWindow {
  return {
    length: CUSTOM,
    from: offer.liveFrom ? localMinute(new Date(offer.liveFrom)) : `${offer.startsAt}T00:00`,
    till: offer.liveUntil ? localMinute(new Date(offer.liveUntil)) : `${offer.endsAt}T23:59`,
  }
}

export const limitsOf = (o: Pick<Offer, 'dailyFrom' | 'dailyTo' | 'perDay'>): PrizeLimits => ({
  from: o.dailyFrom ?? null,
  to: o.dailyTo ?? null,
  perDay: o.perDay ?? null,
})

export const limitsValues = (l: PrizeLimits) => ({ dailyFrom: l.from, dailyTo: l.to, perDay: l.perDay })

/** Why these hours or this count can't be saved, or null. */
export function limitsProblem(l: PrizeLimits): string | null {
  if (Boolean(l.from) !== Boolean(l.to)) return 'Set both the start and the end time.'
  if (l.from && l.from === l.to) return 'The start and the end can not be the same.'
  if (l.perDay !== null && !(Number.isInteger(l.perDay) && l.perDay >= 1 && l.perDay <= 1000))
    return 'Type how many a day, from 1 to 1000.'
  return null
}

/** "4 PM to 7 PM · 10 a day", or null when it has neither. */
export function limitsLabel(l: Partial<PrizeLimits>): string | null {
  const words = [
    l.from && l.to ? `${formatClockTime(l.from)} to ${formatClockTime(l.to)}` : null,
    l.perDay ? `${l.perDay} a day` : null,
  ].filter(Boolean)
  return words.length > 0 ? words.join(' · ') : null
}
