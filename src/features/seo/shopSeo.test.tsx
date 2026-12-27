/** A shop's page tells search engines about that shop, and leaves nothing behind. */
import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it } from 'vitest'
import { MoreShops } from '@/features/businesses/components/MoreShops'
import type { ShopSeo } from '@/features/businesses/publicTypes'
import { useShopSeo } from './useShopSeo'

const seo: ShopSeo = {
  title: 'Chai Point, Jhansi — menu and prices | Listee',
  description: 'Chai Point (cafe in Jhansi): see the menu and prices.',
  image: 'https://img.test/chai.webp',
  url: 'https://listee.org/b/chai-point',
  jsonLd: { '@type': 'Bakery', name: 'Chai Point' },
  moreShops: [{ name: 'Om Bakery', slug: 'om-bakery' }],
}

const content = (selector: string) => document.head.querySelector(selector)?.getAttribute('content')

function Page({ data }: { data?: ShopSeo }) {
  useShopSeo(data)
  return null
}

describe('useShopSeo', () => {
  beforeEach(() => {
    document.head.innerHTML = '<title>Listee</title><meta name="description" content="Listee" />'
  })

  it('fills the head once the shop is there, and drops its data on leaving', () => {
    const { rerender, unmount } = render(<Page />)
    expect(document.title).toBe('Listee')

    rerender(<Page data={seo} />)
    expect(document.title).toBe(seo.title)
    expect(content('meta[name="description"]')).toBe(seo.description)
    expect(content('meta[property="og:image"]')).toBe(seo.image)
    expect(document.head.querySelectorAll('meta[name="description"]')).toHaveLength(1)
    expect(JSON.parse(document.head.querySelector('script[data-seo="shop-jsonld"]')!.textContent!)).toEqual(seo.jsonLd)

    unmount()
    expect(document.head.querySelector('script[data-seo="shop-jsonld"]')).toBeNull()
  })
})

describe('MoreShops', () => {
  const links = () => screen.getAllByRole('link').map((a) => a.getAttribute('href'))

  it('links other shops of the city and the home page', () => {
    render(<MoreShops city="Jhansi" shops={seo.moreShops} />, { wrapper: MemoryRouter })
    expect(screen.getByText('More shops in Jhansi')).toBeTruthy()
    expect(links()).toEqual(['/b/om-bakery', '/'])
  })

  it('names no other shop where the shop keeps to itself', () => {
    render(<MoreShops city="Jhansi" shops={[]} />, { wrapper: MemoryRouter })
    expect(screen.queryByText(/More shops/)).toBeNull()
    expect(links()).toEqual(['/'])
  })
})
