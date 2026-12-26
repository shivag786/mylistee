import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markSpinOffered, openedText, shouldOfferSpin, spinBox } from './spinBox'
import { BOX_WHEEL, boxSlices, sliceFor } from './wheel'

beforeEach(() => localStorage.clear())
afterEach(() => vi.useRealTimers())

describe('spinBox', () => {
  it('keeps the box of each shop until it is too old', () => {
    vi.useFakeTimers()
    spinBox.save('cafe', 'key-1')
    expect(spinBox.get('cafe')).toBe('key-1')
    expect(spinBox.get('other')).toBeNull()
    expect(spinBox.keptTill('cafe')).toMatch(/\d:\d\d/)
    expect(spinBox.keptTill('other')).toBeNull()
    vi.advanceTimersByTime(56 * 60_000)
    expect(spinBox.get('cafe')).toBeNull()
  })

  it('shrugs at broken storage', () => {
    localStorage.setItem('listee.spinBox.cafe', '{oops')
    expect(spinBox.get('cafe')).toBeNull()
  })
})

describe('shouldOfferSpin', () => {
  it('shows the wheel once a day after a scan', () => {
    const today = new Date(2026, 11, 24)
    expect(shouldOfferSpin('cafe', 'table-1', today)).toBe(true)
    markSpinOffered('cafe', today)
    expect(shouldOfferSpin('cafe', 'table-1', today)).toBe(false)
    expect(shouldOfferSpin('cafe', 'table-1', new Date(2026, 11, 25))).toBe(true)
    expect(shouldOfferSpin('cafe', null, new Date(2026, 11, 25))).toBe(false)
  })
})

it('tells how many opened a box, only when the server says so', () => {
  expect(openedText({ people: 12, period: 'today' })).toBe('12 people opened a box today')
  expect(openedText({ people: 7, period: 'week' })).toBe('7 people opened a box this week')
  expect(openedText(null)).toBeNull()
  expect(openedText(undefined)).toBeNull()
})

it('the box wheel stops on the right kind and has no two same colours side by side', () => {
  for (const r of [0, 0.4, 0.999]) {
    expect(BOX_WHEEL[sliceFor('again', false, r)]).toBe('again')
    expect(BOX_WHEEL[sliceFor('box', false, r)]).toBe('gift')
  }
  // Where the shop has "better luck next time", a gift never stops on that slice.
  const unlucky = boxSlices(true).findIndex((s) => s.top === 'OOPS')
  expect(sliceFor('luck', true)).toBe(unlucky)
  for (let r = 0; r < 1; r += 0.05) expect(sliceFor('box', true, r)).not.toBe(unlucky)
  const fills = boxSlices().map((s) => s.fill)
  fills.forEach((f, i) => expect(f).not.toBe(fills[(i + 1) % fills.length]))
})
