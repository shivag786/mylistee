import { describe, expect, it } from 'vitest'
import type { Combo } from './comboTypes'
import type { Product } from './productTypes'
import { LOW_PROFIT_SHARE, giftsFor, spinIdeas, spinPrize, spinTargets } from './spinIdeas'

const dish = (id: string, sellingPrice: number, more: Partial<Product> = {}) =>
  ({
    id,
    name: id,
    sellingPrice,
    isVisible: true,
    inStock: true,
    isBestseller: false,
    imageUrl: null,
    ...more,
  }) as Product

const combo = (id: string, comboPrice: number, items: string[], more: Partial<Combo> = {}) =>
  ({
    id,
    name: id,
    comboPrice,
    imageUrl: null,
    isActiveNow: true,
    autoDisable: false,
    endsAt: null,
    items: items.map((productId) => ({ productId, imageUrl: null })),
    ...more,
  }) as Combo

const menu = [
  dish('Pizza', 300),
  dish('Coke', 40),
  dish('Dip', 20),
  dish('Gone', 10, { inStock: false }),
]
const targets = spinTargets(menu, [combo('Party', 400, ['Pizza', 'Coke'])], '2026-12-24')

describe('spin ideas from the menu', () => {
  it('leaves out sold out dishes and combos that end before the prize', () => {
    expect(targets.map((t) => t.name)).toEqual(['Party', 'Pizza', 'Coke', 'Dip'])
    const ends = combo('Old', 200, [], { autoDisable: true, endsAt: '2026-12-23T12:00:00' })
    expect(spinTargets([], [ends], '2026-12-24')).toEqual([])
    expect(spinTargets([], [ends], '2026-12-23')).toHaveLength(1)
  })

  it('never gives free what is already in the combo', () => {
    expect(giftsFor(targets[0], menu).map((g) => g.name)).toEqual(['Dip'])
  })

  it('writes the prize and what it costs', () => {
    const base = { target: 'combo:Party', gift: 'Dip', often: 'often' as const }
    expect(spinPrize({ ...base, win: 'off', amount: '50' }, targets, menu)).toMatchObject({
      title: '₹50 off Party',
      type: 'flat',
      give: 50,
      pays: 350,
    })
    expect(spinPrize({ ...base, win: 'free', amount: '' }, targets, menu)).toMatchObject({
      title: 'Free Dip with Party',
      type: 'free_item',
      rewardValue: 'FREE Dip',
      give: 20,
      pays: 400,
    })
    for (const amount of ['', '0', '-5', '2.5', '400'])
      expect(spinPrize({ ...base, win: 'off', amount }, targets, menu)).toBeNull()
  })

  it('mixes combos and dishes, skips low profit and what is on the wheel', () => {
    const ideas = spinIdeas(targets, menu, [])
    expect(ideas.map((i) => i.title)).toContain('Free Dip with Party')
    expect(ideas.map((i) => i.title)).toContain('₹30 off Party')
    expect(ideas.every((i) => i.share <= LOW_PROFIT_SHARE)).toBe(true)
    expect(spinIdeas(targets, menu, ['free dip with party']).map((i) => i.title)).not.toContain(
      'Free Dip with Party',
    )
    expect(spinIdeas(targets, menu, ['₹60 off Party']).map((i) => i.title)).not.toContain(
      '₹30 off Party',
    )
    expect(spinIdeas([], [], [])).toEqual([])
  })
})
