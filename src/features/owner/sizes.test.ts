import { describe, expect, it } from 'vitest'
import type { Product } from './productTypes'
import { promotionItem } from './promotionTypes'
import { bySize, offerStart, sizedId, splitSizedId } from './sizes'

const momos = {
  id: 'm', name: 'Momos', sellingPrice: 60, mrp: 70,
  variants: [
    { id: 'h', name: 'Half', price: 60, sellingPrice: 60 },
    { id: 'f', name: 'Full', price: 110, sellingPrice: 110, effectivePrice: 99 },
  ],
} as Product
const tea = { id: 't', name: 'Tea', sellingPrice: 20, variants: [] as Product['variants'] } as Product

describe('sizes as dishes of their own', () => {
  it('gives each size its own line, name and price', () => {
    expect(bySize([momos, tea]).map((p) => [p.id, p.name, p.size, p.effectivePrice ?? p.sellingPrice])).toEqual([
      ['m~h', 'Momos (Half)', 'Half', 60],
      ['m~f', 'Momos (Full)', 'Full', 99],
      ['t', 'Tea', null, 20],
    ])
  })

  it('starts a new offer on the sizes that have none yet', () => {
    expect(offerStart(momos.variants)).toEqual(['h'])
    expect(offerStart(momos.variants.map((v) => ({ ...v, effectivePrice: undefined })))).toEqual(['h', 'f'])
    expect(offerStart(momos.variants.map((v) => ({ ...v, effectivePrice: 1 })))).toEqual(['h', 'f'])
  })

  it('says which size an offer is on', () => {
    expect(promotionItem({ productName: 'Momos', variants: ['f'], sizeNames: ['Full'] })).toBe('Momos (Full)')
    expect(promotionItem({ productName: 'Momos', variants: [], sizeNames: [] })).toBe('Momos')
    expect(promotionItem({ productName: 'Momos', variants: ['x'], sizeNames: [] })).toBe('Momos (size no longer on the menu)')
    expect(promotionItem({ productName: null })).toBe('All products')
  })

  it('puts the dish and the size together and apart', () => {
    expect(splitSizedId(sizedId('m', 'h'))).toEqual({ productId: 'm', variant: 'h' })
    expect(splitSizedId(sizedId('t', null))).toEqual({ productId: 't', variant: null })
  })
})
