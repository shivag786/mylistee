import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { cart, cartCoupon } from '@/features/orders/cartStore'
import { rewardService } from '@/features/rewards/rewardService'
import type { CartQuote, ShopPerks } from '@/features/rewards/types'
import { publicBusinessKeys } from '../hooks/usePublicBusiness'
import type { PublicMenuSection, PublicProduct } from '../publicTypes'
import { TodayDeals } from './TodayDeals'

const slug = 'cake-shop'
const perks: ShopPerks = {
  billDiscount: null,
  comeback: null,
  loyalty: null,
  coupons: [{ code: 'CAKE75', title: 'x', kind: 'code', label: '₹75 off', minBill: 500, expiresAt: null, personal: false }],
}
const shake: PublicProduct = {
  id: 'p1', name: 'Shake', description: null, imageUrl: null, mrp: null, sellingPrice: 100, discountPercent: 0, foodType: 'veg',
  isTodaysSpecial: false, isBestseller: false, isRecommended: false, inStock: true,
  promo: { name: 'Happy hour', type: 'percent', typeLabel: 'Discount', label: '20% OFF', endsAt: null },
}
const menu = (...products: PublicProduct[]): PublicMenuSection[] => [{ id: 's', name: 'S', products }]

function show(props: { menu?: PublicMenuSection[]; perks?: ShopPerks; online?: boolean }) {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } })
  client.setQueryData(publicBusinessKeys.profile(slug), { perks: props.perks })
  const onAdd = vi.fn()
  const onShowMenu = vi.fn()
  render(
    <QueryClientProvider client={client}>
      <MemoryRouter>
        <TodayDeals slug={slug} menu={props.menu ?? []} perks={props.perks} isAuthenticated onAdd={props.online === false ? undefined : onAdd} onShowMenu={onShowMenu} />
      </MemoryRouter>
    </QueryClientProvider>,
  )
  return { onAdd, onShowMenu }
}
const put = (unitPrice: number) =>
  cart.add({ slug, name: 'Cake shop' }, { type: 'product', id: 'c1', name: 'Cake', imageUrl: null, unitPrice })

describe('TodayDeals', () => {
  beforeEach(() => {
    cart.clear()
    cartCoupon.set(null)
    vi.restoreAllMocks()
  })

  it('picks a coupon in one tap, then says how much to add', () => {
    vi.spyOn(rewardService, 'quote').mockResolvedValue({ couponDiscount: 0, couponError: 'Add more' } as CartQuote)
    put(450)
    show({ perks })
    fireEvent.click(screen.getByRole('button', { name: 'Use it' }))
    expect(cartCoupon.get()).toEqual({ slug, code: 'CAKE75' })
    expect(screen.getByRole('button', { name: '₹50 more to go' })).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: 'Remove' }))
    expect(cartCoupon.get()).toBeNull()
  })

  it('shows what the server took off once the bill is big enough', async () => {
    vi.spyOn(rewardService, 'quote').mockResolvedValue({ couponDiscount: 75, couponError: null } as CartQuote)
    put(525)
    cartCoupon.set({ slug, code: 'CAKE75' })
    show({ perks })
    expect(await screen.findByText(/Applied, you save ₹75/)).toBeTruthy()
  })

  it('says why the server refused a coupon', async () => {
    vi.spyOn(rewardService, 'quote').mockResolvedValue({ couponDiscount: 0, couponError: 'You’ve already used this coupon.' } as CartQuote)
    put(525)
    cartCoupon.set({ slug, code: 'CAKE75' })
    show({ perks })
    expect(await screen.findByText('You’ve already used this coupon.')).toBeTruthy()
    expect(screen.queryByText(/Applied/)).toBeNull()
  })

  it('adds a single dish on offer; several open the menu at the first', () => {
    const one = show({ menu: menu(shake) })
    fireEvent.click(screen.getByRole('button', { name: 'Add to cart' }))
    expect(one.onAdd).toHaveBeenCalledWith(expect.objectContaining({ id: 'p1', unitPrice: 100 }))
    const many = show({ menu: menu(shake, { ...shake, id: 'p2', name: 'Tea' }) })
    fireEvent.click(screen.getByRole('button', { name: 'See items' }))
    expect(many.onShowMenu).toHaveBeenCalledWith('p1')
  })

  it('only offers the code to copy while the shop takes no online orders', () => {
    show({ perks, online: false })
    expect(screen.queryByRole('button', { name: 'Use it' })).toBeNull()
    expect(screen.getByRole('button', { name: /CAKE75/ })).toBeTruthy()
  })
})
