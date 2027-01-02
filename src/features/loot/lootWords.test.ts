import { expect, test } from 'vitest'
import { headingOf } from './engine/heading'
import { casting, LEVELS, scatter, wrap } from './engine/lootGame'
import { LOOT_WORDS } from './lootWords'

test('every level has its hint, and nothing said is empty', () => {
  for (const words of Object.values(LOOT_WORDS)) {
    expect(words.hints).toHaveLength(LEVELS.length)
    for (const line of Object.values(words.lines)) expect(line).toBeTruthy()
  }
})

test('hiding places go all the way round, never two alike side by side', () => {
  for (let n = 0; n < 50; n++) {
    const places = scatter(n)
    places.forEach((p, i) => {
      const next = places[(i + 1) % places.length]
      expect(next.prop).not.toBe(p.prop)
      expect(Math.abs(wrap(next.a - p.a))).toBeGreaterThan(0.6)
    })
  }
})

test('plays differ: another runner, and other places', () => {
  const plays = Array.from({ length: 40 }, () => JSON.stringify(casting()))
  expect(new Set(plays).size).toBeGreaterThan(5)
  for (const [one, two, pair, car] of plays.map((p) => JSON.parse(p) as string[][])) {
    expect(one[0]).not.toBe(two[0])
    expect(new Set(pair).size).toBe(2)
    expect(new Set(car).size).toBe(2)
  }
  expect(scatter(0)).not.toEqual(scatter(0))
})

test('turning the upright phone to the right raises its heading; flat it has none', () => {
  // The browser counts alpha against the clock.
  expect(headingOf(0, 90, 0)).toBeCloseTo(0)
  expect(headingOf(330, 90, 0)).toBeCloseTo(Math.PI / 6)
  expect(headingOf(0, 0, 0)).toBeNull()
})

test('the Hindi words are Hindi, and both say that there is no prize', () => {
  const lines = (lang: 'hi' | 'en') => Object.values(LOOT_WORDS[lang].lines).join(' ')
  expect(lines('hi')).toMatch(/[\u0900-\u097F]/)
  expect(lines('en')).not.toMatch(/[\u0900-\u097F]/)
  expect(LOOT_WORDS.hi.trial).toContain('इनाम नहीं')
  expect(LOOT_WORDS.en.trial).toContain('no prize')
})
