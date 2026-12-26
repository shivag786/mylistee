import { formatClockTime } from '@/utils/format'
import type { Offer } from './types'

/**
 * When a prize can be won: any time the shop is open, or only in some hours of
 * the day. The same for the wheel and the games, which run every day.
 */

/** "HH:MM" from and to, both or none; null = whenever the shop is open. `perDay` null = no limit. */
export interface PrizeLimits {
  from: string | null
  to: string | null
  perDay: number | null
}

export const NO_LIMITS: PrizeLimits = { from: null, to: null, perDay: null }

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

/** ISO days of the week, as the server keeps the shop's day off. */
export const WEEK = [
  { day: 1, short: 'Mon', name: 'Monday' },
  { day: 2, short: 'Tue', name: 'Tuesday' },
  { day: 3, short: 'Wed', name: 'Wednesday' },
  { day: 4, short: 'Thu', name: 'Thursday' },
  { day: 5, short: 'Fri', name: 'Friday' },
  { day: 6, short: 'Sat', name: 'Saturday' },
  { day: 7, short: 'Sun', name: 'Sunday' },
]

/** "Every day, 9 AM to 9 PM", "Every day except Monday, all day". */
export function playDays({ hours, offDay }: Pick<PlayTimes, 'hours' | 'offDay'>): string {
  const off = WEEK.find((d) => d.day === offDay)
  const days = off ? `Every day except ${off.name}` : 'Every day'
  return `${days}, ${hours ? `${formatClockTime(hours.from)} to ${formatClockTime(hours.to)}` : 'all day'}`
}

/** When customers can play here: the wheel and every game keep the same times. */
export interface PlayTimes {
  /** The shop's hours; null = none given, so all day. */
  hours: { from: string; to: string } | null
  /** 1 = Monday … 7 = Sunday; null = no day off. */
  offDay: number | null
  openNow: boolean
  /** Set while it is shut. */
  opensAt: string | null
  /** Set while it is open. */
  closesAt: string | null
}
