import { describe, expect, it } from 'vitest'
import type { PublicOffer } from '@/features/businesses/publicTypes'
import { wheelSlices } from './wheel'

const prizes = (n: number): PublicOffer[] =>
  Array.from({ length: n }, (_, i) => ({
    id: `p${i}`, title: `Prize ${i}`, description: null, type: 'flat', typeLabel: 'Flat', rewardValue: `₹${i} OFF`, imageUrl: null,
  }))

describe('wheelSlices', () => {
  it('shows only real prizes, going round again for a short list', () => {
    expect(wheelSlices(prizes(3)).map((s) => s.top)).toEqual(['₹0', '₹1', '₹2', '₹0', '₹1', '₹2'])
    expect(wheelSlices(prizes(7))).toHaveLength(7)
    expect(wheelSlices([])).toEqual([])
  })

  it('never puts the same colour side by side', () => {
    for (let n = 3; n <= 20; n++) {
      const fills = wheelSlices(prizes(n)).map((s) => s.fill)
      fills.forEach((fill, i) => expect(fill, `${n} prizes, slice ${i}`).not.toBe(fills[(i + 1) % fills.length]))
    }
  })

  it('splits the prize into a big word and the rest', () => {
    const [slice] = wheelSlices([{ ...prizes(1)[0], rewardValue: 'FREE cold drink' }])
    expect([slice.top, slice.bottom]).toEqual(['FREE', 'COLD DRINK'])
  })
})
