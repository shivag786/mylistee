import { describe, expect, it } from 'vitest'
import type { PublicBusinessResponse } from '@/features/businesses/publicTypes'
import { shopPreview, shopPreviewUrl, withPreview } from './shopPreview'

const shop = (over: object) =>
  ({ business: { ordersPaused: true, tableOrdersPaused: true, menuOnly: true, service: { modes: ['pickup'] }, ...over } }) as unknown as PublicBusinessResponse

describe('shop preview', () => {
  it('is off on a normal visit, so the shop is shown as it is', () => {
    expect(shopPreview).toBeNull()
    const real = shop({})
    expect(withPreview(real)).toBe(real)
  })

  it('shows one switch as on without touching the other', () => {
    const b = withPreview(shop({}), { kind: 'table', on: true }).business
    expect(b.tableOrdersPaused).toBe(false)
    expect(b.ordersPaused).toBe(true)
    expect(b.menuOnly).toBe(false)
    expect(b.service.modes).toContain('dine_in')
  })

  it('shows menu only when both would be off', () => {
    expect(withPreview(shop({ ordersPaused: false, menuOnly: false }), { kind: 'online', on: false }).business.menuOnly).toBe(true)
    expect(withPreview(shop({ tableOrdersPaused: false }), { kind: 'online', on: false }).business.menuOnly).toBe(false)
  })

  it('names the table in the address only for a table QR', () => {
    expect(shopPreviewUrl('demo', 'table', true, 't1')).toBe('/b/demo?preview=table-on&table=t1')
    expect(shopPreviewUrl('demo', 'online', false, 't1')).toBe('/b/demo?preview=online-off')
  })
})
