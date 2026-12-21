import { describe, expect, it } from 'vitest'
import { READY_WHEELS, howOftenOf, spinText, wheelFor } from './spinBuilder'

describe('spin builder', () => {
  it('writes the wheel text from the kind and value', () => {
    expect(spinText('percentage', { amount: '20' })).toEqual({ title: '20% off your bill', reward: '20% OFF' })
    expect(spinText('flat', { amount: '50', minBill: '300' }).title).toBe('₹50 off your bill on bills over ₹300')
    expect(spinText('free_item', { item: 'Cold coffee' }).reward).toBe('FREE Cold coffee')
    expect(spinText('percentage', {}).title).toBe('')
  })

  it('maps weights and shop types', () => {
    expect(howOftenOf(1)).toBe('rarely')
    expect(howOftenOf(3)).toBe('sometimes')
    expect(howOftenOf(10)).toBe('often')
    expect(wheelFor('sweet-shop')).toBe('bakery')
    expect(wheelFor('hotel')).toBe('restaurant')
    expect(wheelFor(undefined)).toBe('cafe')
  })

  it('every ready wheel has six slices with words', () => {
    for (const w of Object.values(READY_WHEELS)) {
      expect(w.slices).toHaveLength(6)
      for (const s of w.slices) expect(spinText(s.kind, s).title.length).toBeGreaterThan(2)
    }
  })
})
