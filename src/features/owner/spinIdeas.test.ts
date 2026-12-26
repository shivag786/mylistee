import { describe, expect, it } from 'vitest'
import type { Combo } from './comboTypes'
import type { Product } from './productTypes'
import { LOW_PROFIT_SHARE, comboPrize, comboStartPrice, giftsFor, prizeParts, spinIdeas, spinPrize, spinTargets } from './spinIdeas'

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
const targets = spinTargets(menu, [combo('Party', 400, ['Pizza', 'Coke'])])

describe('spin ideas from the menu', () => {
  it('leaves out sold out dishes and combos that end before the prize', () => {
    expect(targets.map((t) => t.name)).toEqual(['Party', 'Pizza', 'Coke', 'Dip'])
    const ends = combo('Old', 200, [], { autoDisable: true, endsAt: '2026-12-23T12:00:00' })
    expect(spinTargets([], [ends])).toEqual([])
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
    expect(spinPrize({ ...base, win: 'percent', amount: '15' }, targets, menu)).toMatchObject({
      title: '15% off Party',
      type: 'percentage',
      rewardValue: '15% OFF Party',
      give: 60,
      pays: 340,
      share: 15,
    })
    for (const amount of ['', '0', '-5', '2.5', '100'])
      expect(spinPrize({ ...base, win: 'percent', amount }, targets, menu)).toBeNull()
    for (const amount of ['', '0', '-5', '2.5', '400'])
      expect(spinPrize({ ...base, win: 'off', amount }, targets, menu)).toBeNull()
  })

  it('leaves whole rupees to pay after a percent off', () => {
    const odd = [{ ...targets[0], price: 165 }]
    const at = (amount: string) =>
      spinPrize({ target: odd[0].key, win: 'percent', amount, gift: '', often: 'often' }, odd, menu)
    expect(at('7')).toMatchObject({ pays: 153, give: 12 })
    expect(at('10')).toMatchObject({ pays: 149, give: 16 })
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

describe('a combo made for the wheel', () => {
  const two = [
    { name: 'Pizza', price: 300, quantity: 1 },
    { name: 'Coke', price: 40, quantity: 2 },
  ]

  it('says its dishes and the price winners pay', () => {
    expect(comboPrize(two, 340, 'often')).toMatchObject({
      title: 'Pizza + 2× Coke for ₹340',
      type: 'combo',
      rewardValue: '₹340 COMBO',
      weight: 6,
      give: 40,
      pays: 340,
      share: 11,
    })
  })

  it('needs two dishes and a whole price below theirs', () => {
    expect(comboPrize(two.slice(0, 1), 200, 'often')).toBeNull()
    for (const price of [0, -5, 99.5, 380, 500, NaN]) expect(comboPrize(two, price, 'often')).toBeNull()
  })

  it('starts below the total, even for a tiny combo', () => {
    expect(comboStartPrice(380)).toBe(350)
    expect(comboStartPrice(12)).toBe(2)
    expect(comboStartPrice(8)).toBe(1)
  })

  it('reads a saved prize back so it can be edited', () => {
    const drafts = [
      { target: 'combo:Party', win: 'off' as const, amount: '50', gift: '', often: 'rarely' as const },
      { target: 'product:Pizza', win: 'percent' as const, amount: '10', gift: '', often: 'often' as const },
      { target: 'product:Pizza', win: 'free' as const, amount: '', gift: 'Dip', often: 'often' as const },
    ]
    for (const draft of drafts) {
      const made = spinPrize(draft, targets, menu)!
      expect(prizeParts(made, targets, menu)?.draft).toEqual(draft)
    }
    const party = comboPrize(
      [
        { name: 'Pizza', price: 300, quantity: 1 },
        { name: 'Coke', price: 40, quantity: 2 },
      ],
      330,
      'sometimes',
    )!
    expect(prizeParts(party, targets, menu)).toEqual({
      draft: null,
      dishes: [
        { productId: 'Pizza', quantity: 1 },
        { productId: 'Coke', quantity: 2 },
      ],
      price: '330',
      often: 'sometimes',
    })
    expect(prizeParts({ title: '10% off next bill', weight: 2 }, targets, menu)).toBeNull()
    expect(prizeParts({ title: 'Gone + Coke for ₹40', weight: 2 }, targets, menu)).toBeNull()
  })
})
