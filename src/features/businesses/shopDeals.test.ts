import { describe, expect, it } from 'vitest'
import type { PublicMenuSection, PublicProduct } from './publicTypes'
import { sharedEnd, shopDeals } from './shopDeals'

const product = (name: string, promo: PublicProduct['promo'], inStock = true): PublicProduct => ({
  id: name, name, description: null, imageUrl: null, mrp: null, sellingPrice: 100, discountPercent: 0, foodType: 'veg',
  isTodaysSpecial: false, isBestseller: false, isRecommended: false, inStock, promo,
})
const menu = (...products: PublicProduct[]): PublicMenuSection[] => [{ id: 's', name: 'S', products }]
const happy = { name: 'Happy hour', type: 'percent', typeLabel: 'Discount', label: '20% OFF', endsAt: '2026-12-23T17:30:00Z' }

describe('shopDeals', () => {
  it('shows one card per offer, not per item', () => {
    const deals = shopDeals(menu(product('Shake', happy), product('Coffee', happy), product('Tea', happy, false)))
    expect(deals).toHaveLength(1)
    expect(deals[0]).toMatchObject({ title: '20% OFF', note: 'Shake aur 1 item par' })
    expect(sharedEnd(deals)).toBe(happy.endsAt)
  })

  it('adds the bill discount, codes and next visit; no shared clock then', () => {
    const deals = shopDeals(menu(product('Shake', happy)), {
      billDiscount: { minBill: 300, label: '10% off' },
      comeback: { days: 15, minBill: 499, label: '₹50 off' },
      loyalty: null,
      coupons: [{ code: 'AB12', title: 'x', kind: 'code', label: '₹75 off', minBill: 500, expiresAt: null, personal: false }],
    })
    expect(deals.map((d) => d.title)).toEqual(['20% OFF', '10% off', '₹75 off', '₹50 off'])
    expect(sharedEnd(deals)).toBeNull()
    expect(shopDeals([])).toEqual([])
  })
})
