import { describe, expect, it } from 'vitest'
import { whenText } from '@/utils/timeLeft'
import type { Offer } from './types'
import { CUSTOM, NO_LIMITS, customTimes, limitsLabel, limitsProblem, newWindow, windowOf, windowValues } from './prizeTime'
import { dayFromToday } from './components/grow/growTime'

describe('when a prize can be won', () => {
  it('runs whole days, or exactly from one time to another', () => {
    expect(windowValues(newWindow('today'))).toEqual({
      startsAt: dayFromToday(0), endsAt: dayFromToday(0), liveFrom: null, liveUntil: null,
    })
    expect(windowValues(newWindow('week'))?.endsAt).toBe(dayFromToday(6))
    const now = new Date('2026-12-28T13:00')
    const own = { length: CUSTOM, from: '2026-12-29T15:00', till: '2026-12-31T18:30' }
    expect(windowValues(own, now)).toEqual({
      startsAt: '2026-12-29', endsAt: '2026-12-31',
      liveFrom: new Date('2026-12-29T15:00').toISOString(), liveUntil: new Date('2026-12-31T18:30').toISOString(),
    })
    // Begun already: from now on.
    expect(customTimes({ ...own, from: '2026-12-28T09:00' }, now)?.from).toBeNull()
    expect(windowValues({ ...own, till: '2026-12-29T14:00' }, now)).toBeNull()
    expect(windowValues({ ...own, from: '', till: '' }, now)).toBeNull()
    expect(windowValues({ ...own, from: '2026-12-01T10:00', till: '2026-12-28T12:00' }, now)).toBeNull()
  })

  it('opens a saved prize on its own times', () => {
    const offer = { startsAt: '2026-12-28', endsAt: '2026-12-30' } as Offer
    expect(windowOf(offer)).toEqual({ length: CUSTOM, from: '2026-12-28T00:00', till: '2026-12-30T23:59' })
    expect(windowOf({ ...offer, liveUntil: new Date('2026-12-30T17:00').toISOString() }).till).toBe('2026-12-30T17:00')
  })

  it('has hours of the day and a daily count', () => {
    expect(limitsLabel(NO_LIMITS)).toBeNull()
    expect(limitsLabel({ from: '16:00', to: '19:30', perDay: 10 })).toBe('4 PM to 7:30 PM · 10 a day')
    expect(limitsProblem(NO_LIMITS)).toBeNull()
    expect(limitsProblem({ from: '16:00', to: '', perDay: null })).toContain('both')
    expect(limitsProblem({ from: '16:00', to: '16:00', perDay: null })).toContain('same')
    expect(limitsProblem({ ...NO_LIMITS, perDay: 0 })).toContain('how many')
  })

  it('says when something opens', () => {
    const now = new Date('2026-12-28T13:00')
    expect(whenText('2026-12-28T16:00', now)).toMatch(/^at 4:00\s?pm$/i)
    expect(whenText('2026-12-29T09:00', now)).toMatch(/^tomorrow at 9:00\s?am$/i)
    expect(whenText('2026-12-29T00:00', now)).toBe('tomorrow')
    expect(whenText('2026-12-31T09:00', now)).toMatch(/^on 31 Dec at 9:00\s?am$/i)
  })
})
