import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { markSpinOffered, openedText, shouldOfferSpin, spinBox, tillText } from './spinBox'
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
  expect(openedText({ people: 12, period: 'today' })).toBe('Aaj 12 logon ne box khola')
  expect(openedText({ people: 7, period: 'week' })).toBe('Is hafte 7 logon ne box khola')
  expect(openedText(null)).toBeNull()
  expect(openedText(undefined)).toBeNull()
})

it('says till when a prize can be used', () => {
  const now = new Date(2026, 11, 24, 12)
  expect(tillText(new Date(2026, 11, 24, 23, 59).toISOString(), now)).toBe('Aaj raat tak use karo')
  expect(tillText(new Date(2026, 11, 28).toISOString(), now)).toBe('28 Dec tak use karo')
  expect(tillText(null)).toBeNull()
})

it('the box wheel stops on the right kind and has no two same colours side by side', () => {
  for (const r of [0, 0.4, 0.999]) {
    expect(BOX_WHEEL[sliceFor('again', r)]).toBe('again')
    expect(BOX_WHEEL[sliceFor('box', r)]).toBe('gift')
  }
  const fills = boxSlices().map((s) => s.fill)
  fills.forEach((f, i) => expect(f).not.toBe(fills[(i + 1) % fills.length]))
})
