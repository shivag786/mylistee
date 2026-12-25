import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { publicBusinessKeys } from '@/features/businesses/hooks/usePublicBusiness'
import { rewardService } from '@/features/rewards/rewardService'
import type { CartQuote, ShopPerks } from '@/features/rewards/types'
import { suggestCoupon } from '@/features/rewards/useShopOffer'
import { cart, cartCoupon } from './cartStore'
import { CartOffers } from './CartOffers'

vi.mock('@/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))

const slug = 'cake-shop'
const coupon = (code: string, label: string, minBill: number | null) => ({ code, title: label, kind: 'code' as const, label, minBill, expiresAt: null, personal: false })
const perks: ShopPerks = { billDiscount: null, comeback: null, loyalty: null, coupons: [coupon('BIG150', '₹150 off', 900), coupon('CAKE75', '₹75 off', 500)] }

function show() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(publicBusinessKeys.profile(slug), { business: { menu: [] }, perks })
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <CartOffers slug={slug} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}
const put = (unitPrice: number) => cart.add({ slug, name: 'Cake shop' }, { type: 'product', id: 'c1', name: 'Cake', imageUrl: null, unitPrice })

describe('CartOffers', () => {
  beforeEach(() => {
    cart.clear()
    cartCoupon.set(null)
    vi.restoreAllMocks()
    vi.spyOn(rewardService, 'quote').mockResolvedValue({ couponDiscount: 0, couponError: null } as CartQuote)
  })

  it('says nothing until something is in the cart', () => {
    show()
    expect(screen.queryByText(/offer/)).toBeNull()
  })

  it('tells how much more reaches the nearest coupon, and lists every offer', () => {
    put(450)
    show()
    expect(screen.getByText('Add ₹50 more for ₹75 off')).toBeTruthy()
    expect(screen.queryByText('Today’s offers')).toBeNull()
    fireEvent.click(screen.getByRole('button', { name: '2 offers' }))
    expect(screen.getByText('Today’s offers')).toBeTruthy()
  })

  it('puts a coupon the bill already reaches on in one tap', () => {
    put(520)
    show()
    fireEvent.click(screen.getByRole('button', { name: 'Apply' }))
    expect(cartCoupon.get()).toEqual({ slug, code: 'CAKE75' })
  })

  it('stays quiet while the items join an order already placed', () => {
    put(520)
    cart.startAddTo({ slug, name: 'Cake shop' }, { id: 'o1', token: 'A1' })
    put(520)
    show()
    expect(screen.queryByText(/offer/)).toBeNull()
  })
})

describe('suggestCoupon', () => {
  it('prefers the biggest coupon reached, else the nearest one', () => {
    expect(suggestCoupon(perks, 950)?.code).toBe('BIG150')
    expect(suggestCoupon(perks, 600)?.code).toBe('CAKE75')
    expect(suggestCoupon(perks, 100)).toEqual({ code: 'CAKE75', label: '₹75 off', left: 400 })
  })
  it('leaves it to the bill discount when the shop has one', () => {
    expect(suggestCoupon({ ...perks, billDiscount: { minBill: 300, label: '10% off' } }, 600)).toBeNull()
  })
})
