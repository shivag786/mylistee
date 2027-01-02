import { expect, test } from 'vitest'
import { LEVELS } from './engine/lootGame'
import { LOOT_WORDS } from './lootWords'

test('every level has its hint and its lines in both languages', () => {
  for (const words of Object.values(LOOT_WORDS)) {
    expect(words.hints).toHaveLength(LEVELS.length)
    for (const level of LEVELS) {
      expect(words.lines[level.start]).toBeTruthy()
      expect(words.lines[level.hit]).toBeTruthy()
    }
  }
})

test('the Hindi words are Hindi, and both say that there is no prize', () => {
  const lines = (lang: 'hi' | 'en') => Object.values(LOOT_WORDS[lang].lines).join(' ')
  expect(lines('hi')).toMatch(/[\u0900-\u097F]/)
  expect(lines('en')).not.toMatch(/[\u0900-\u097F]/)
  expect(LOOT_WORDS.hi.trial).toContain('इनाम नहीं')
  expect(LOOT_WORDS.en.trial).toContain('no prize')
})
