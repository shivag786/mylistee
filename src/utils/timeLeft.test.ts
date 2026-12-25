import { expect, it } from 'vitest'
import { clockText, momentText } from './timeLeft'

const at = (d: number, h: number, m: number, s: number) => (((d * 24 + h) * 60 + m) * 60 + s) * 1000

it('counts down to the second in the last day', () => {
  expect(clockText(at(2, 5, 9, 0))).toBe('2d 05h')
  expect(clockText(at(0, 5, 42, 14))).toBe('05h 42m 14s')
  expect(clockText(at(0, 0, 42, 4))).toBe('42m 04s')
  expect(clockText(-5)).toBe('00m 00s')
})

it('names the day only when it is not today', () => {
  const now = new Date(2026, 11, 25, 12)
  expect(momentText(new Date(2026, 11, 25, 19).toISOString(), now)).toBe('7:00 pm')
  expect(momentText(new Date(2026, 11, 24, 19).toISOString(), now)).toBe('24 Dec, 7:00 pm')
})
