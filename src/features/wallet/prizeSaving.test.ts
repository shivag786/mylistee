import { expect, it } from 'vitest'
import { prizeWords, savedOn, saveTitle } from './prizeSaving'

it('tells the saving only when there is a real price to compare', () => {
  expect(savedOn({ normalPrice: 165, payPrice: 99 })).toBe(66)
  expect(savedOn({ normalPrice: 55, payPrice: 0 })).toBe(55)
  expect(savedOn({ normalPrice: null, payPrice: null })).toBeNull()
  expect(savedOn({})).toBeNull()
  expect(saveTitle({ normalPrice: 165, payPrice: 99 }, 'You won!')).toBe('You save ₹66!')
  expect(saveTitle({}, 'You won!')).toBe('You won!')
})

it('says a prize once', () => {
  expect(prizeWords({ title: '₹20 off next bill', rewardValue: '20' })).toBe('₹20 off next bill')
  expect(prizeWords({ title: 'Festive treat', rewardValue: '10% off' })).toBe('10% off')
  expect(prizeWords({ title: 'Free tea', rewardValue: null })).toBe('Free tea')
})
