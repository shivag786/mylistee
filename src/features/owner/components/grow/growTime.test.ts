import { describe, expect, it } from 'vitest'
import { dayFromToday, endTime, untilLabel, withNumber } from './growTime'

const now = new Date(2026, 11, 24, 17, 0)

describe('endTime', () => {
  it('counts hours from now', () => {
    expect(endTime('2', '', now)).toEqual(new Date(2026, 11, 24, 19, 0))
    expect(endTime('24', '', now)).toEqual(new Date(2026, 11, 25, 17, 0))
  })

  it('takes a picked time only when it is later than now', () => {
    expect(endTime('custom', '2026-12-26T11:30', now)).toEqual(new Date(2026, 11, 26, 11, 30))
    expect(endTime('custom', '2026-12-24T16:59', now)).toBeNull()
    expect(endTime('custom', '', now)).toBeNull()
  })
})

it('puts a new price into the words of an idea', () => {
  expect(withNumber('Combo ₹279 · 279 grams, not ₹2790', 279, 265)).toBe('Combo ₹265 · 279 grams, not ₹2790')
  expect(withNumber('10% off, 110% taste', 10, 15)).toBe('15% off, 110% taste')
  expect(withNumber('₹279', 279, 0)).toBe('₹279')
})

describe('untilLabel', () => {
  it('names the hour, and a whole day without one', () => {
    expect(untilLabel(new Date(`${dayFromToday(0)}T18:30`).toISOString())).toMatch(/^Till 6:30.pm today$/i)
    expect(untilLabel(new Date(`${dayFromToday(1)}T18:30`).toISOString())).toMatch(/^Till 6:30.pm tomorrow$/i)
    expect(untilLabel(new Date(`${dayFromToday(0)}T23:59:59`).toISOString())).toBe('Till tonight')
    expect(untilLabel(dayFromToday(1))).toBe('Till tomorrow night')
    expect(untilLabel(null)).toBe('No end date')
  })
})
