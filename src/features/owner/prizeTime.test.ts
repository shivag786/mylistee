import { describe, expect, it } from 'vitest'
import { whenText } from '@/utils/timeLeft'
import { NO_LIMITS, limitsLabel, limitsProblem, playDays } from './prizeTime'

describe('when a prize can be won', () => {
  it('says the days and hours it runs', () => {
    const hours = { from: '09:00', to: '21:30' }
    expect(playDays({ hours, offDay: null })).toBe('Every day, 9 AM to 9:30 PM')
    expect(playDays({ hours, offDay: 1 })).toBe('Every day except Monday, 9 AM to 9:30 PM')
    expect(playDays({ hours: null, offDay: 7 })).toBe('Every day except Sunday, all day')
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
