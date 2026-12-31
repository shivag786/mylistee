import { describe, expect, it } from 'vitest'
import { bigIdeas, draftsFrom, MAX_IDEAS, normalPrice, priceAt, prizeName, prizeProblem, safeIdea, smallIdeas } from './prizeDraft'
import type { GameDish, GameRun, PrizeDraft } from './types'

const dish = (productId: string, price: number): GameDish => ({
  productId,
  name: productId,
  category: null,
  imageUrl: null,
  mrp: null,
  price,
})
const menu = [dish('Coffee', 80), dish('Burger', 90)]
const limits = { min: 2, max: 5 }
const any = { at: null, from: null, to: null, perDay: null }
const one: PrizeDraft = {
  ...any,
  kind: 'product',
  items: [{ productId: 'Coffee', quantity: 1 }],
  price: 59,
}
const combo: PrizeDraft = {
  ...any,
  kind: 'combo',
  items: [
    { productId: 'Coffee', quantity: 1 },
    { productId: 'Burger', quantity: 2 },
  ],
  price: 200,
}

describe('prizes of a game', () => {
  it('adds up what customers pay today', () => {
    expect(normalPrice(combo, menu)).toBe(260)
    expect(prizeName(combo, menu)).toBe('Coffee + 2× Burger')
    expect(normalPrice({ items: [{ productId: 'Gone', quantity: 1 }] }, menu)).toBeNull()
  })

  it('suggests the cheapest dish of the prizes, for a little less', () => {
    expect(safeIdea([combo], menu, 5)).toEqual({ ...one, at: 5, price: 72 })
    expect(safeIdea([], menu, 5)).toBeNull()
  })

  it('lets the price only go down', () => {
    expect(prizeProblem(one, menu, limits)).toBeNull()
    expect(prizeProblem({ ...one, price: 80 }, menu, limits)).toContain('less than ₹80')
    expect(prizeProblem({ ...one, price: 0 }, menu, limits)).toBeTruthy()
    expect(prizeProblem({ ...one, kind: 'combo' }, menu, limits)).toContain('at least 2')
    expect(priceAt(80, 25)).toBe(60)
    // A cheap dish still gets cheaper, and never free.
    expect(priceAt(5, 1)).toBe(4)
    expect(priceAt(1.5, 50)).toBe(1)
  })

  it('brings back last prizes that still fit the menu', () => {
    const run = {
      prizes: [
        { ...one, at: 5, from: '16:00', to: '19:00', perDay: 3, id: 'a', won: 2 },
        { ...combo, id: 'b', items: [{ productId: 'Gone', quantity: 1 }] },
      ],
    } as unknown as GameRun
    expect(draftsFrom(run, menu, limits)).toEqual([{ ...one, at: 5, from: '16:00', to: '19:00', perDay: 3 }])
    expect(draftsFrom(null, menu, limits)).toEqual([])
  })
})

describe('ideas from the menu', () => {
  const long = [dish('Tea', 20), dish('Soda', 40), dish('Coffee', 80), dish('Burger', 90), dish('Pizza', 150), dish('Pasta', 180), dish('Thali', 220), dish('Cake', 400), dish('Feast', 600)]

  it('gives at most five big ones, each worth less than the menu price', () => {
    const ideas = bigIdeas(long, [])
    expect(ideas).toHaveLength(MAX_IDEAS)
    for (const i of ideas) expect(prizeProblem(i, long, limits)).toBeNull()
    expect(bigIdeas(long, [ideas[0]]).map((i) => prizeName(i, long))).not.toContain(prizeName(ideas[0], long))
  })

  it('gives small ones from the cheapest dishes until a big one is picked', () => {
    expect(smallIdeas(long, [], 5).map((i) => prizeName(i, long))).toEqual(['Tea', 'Soda', 'Coffee', 'Burger', 'Pizza'])
    expect(smallIdeas(menu, [combo], 5)).toEqual([safeIdea([combo], menu, 5)])
  })

  it('never offers another size of the same dish as the free one', () => {
    const sizes = [dish('m~h', 60), dish('m~f', 110), dish('Tea', 100)]
    for (const i of bigIdeas(sizes, [])) expect(i.items.map((x) => x.productId.split('~')[0])).toHaveLength(new Set(i.items.map((x) => x.productId.split('~')[0])).size)
  })
})
