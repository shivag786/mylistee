import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { OWNER_NAV } from '@/features/owner/ownerNav'
import { MENU_TEMPLATES, menuTemplate } from '@/features/owner/menuTemplates'
import {
  ALWAYS_SHOWN,
  arrangeOwnerNav,
  completeOwnerMenu,
  defaultOwnerMenu,
  keepPagesInUse,
  layoutForCategory,
  ownerMenuStateFor,
  type OwnerMenuState,
} from '@/features/owner/ownerMenuLayout'

const R = ROUTES.owner
const pagesOf = (groups: { items: { to: string }[] }[]) => groups.flatMap((g) => g.items.map((i) => i.to))

describe('owner menu layout', () => {
  it('places every page once in each template', () => {
    for (const t of MENU_TEMPLATES) {
      const pages = pagesOf(menuTemplate(t.id))
      expect(new Set(pages).size).toBe(pages.length)
      expect([...pages].sort()).toEqual(OWNER_NAV.map((i) => i.to).sort())
    }
  })

  it('gives the short menu when nothing is saved, the rest folded under More tools', () => {
    const groups = arrangeOwnerNav(OWNER_NAV, null)
    expect(groups.map((g) => g.id)).toEqual(['home', 'menu', 'grow', 'money', 'customers', 'account', 'more-tools'])
    const tools = groups.at(-1)!
    expect(tools.folded).toBe(true)
    expect(tools.items.map((i) => i.to)).toEqual(expect.arrayContaining([R.rawStock, R.whatsapp, R.khata, R.cakes]))
    expect(pagesOf(groups)).not.toContain(R.reels)
    expect(pagesOf(defaultOwnerMenu().groups)).toHaveLength(OWNER_NAV.length)
  })

  it('moves, hides and locks pages; new pages keep their place', () => {
    const layout = {
      groups: [
        { id: 'money', title: 'Money', items: [{ to: R.cash, state: 'show' as const }, { to: R.khata, state: 'lock' as const }, { to: R.reviews, state: 'more' as const }] },
        { id: 'home', title: '', items: [{ to: R.dashboard, state: 'show' as const }, { to: R.reels, state: 'hide' as const }] },
      ],
    }
    const groups = arrangeOwnerNav(OWNER_NAV, layout)
    expect(groups[0].items.map((i) => [i.to, i.locked])).toEqual([[R.cash, false], [R.khata, true]])
    expect(groups.at(-1)).toMatchObject({ id: 'more-tools', folded: true, title: 'More tools', items: [{ to: R.reviews }] })
    expect(pagesOf(groups)).not.toContain(R.reels)
    expect(pagesOf(groups)).toContain(R.orders)
    expect(pagesOf(completeOwnerMenu(layout).groups)).toHaveLength(OWNER_NAV.length)

    expect(ownerMenuStateFor(`${R.khata}/x`, layout)).toBe('lock')
    expect(ownerMenuStateFor(R.reels, layout)).toBe('hide')
    expect(ownerMenuStateFor(R.reviews, layout)).toBe('more')
  })

  it('never hides or locks the pages a shop cannot work without', () => {
    for (const state of ['hide', 'lock', 'more'] satisfies OwnerMenuState[]) {
      const layout = { groups: [{ id: 'x', title: 'X', items: ALWAYS_SHOWN.map((to) => ({ to, state })) }] }
      const items = arrangeOwnerNav(OWNER_NAV, layout)[0].items
      expect(items.map((i) => i.to)).toEqual([...ALWAYS_SHOWN])
      expect(items.every((i) => !i.locked)).toBe(true)
      for (const to of ALWAYS_SHOWN) expect(ownerMenuStateFor(to, layout)).toBe('show')
    }
  })

  it('keeps a page the shop works with up with its daily pages', () => {
    const cafe = { groups: menuTemplate('cafe') }
    const kept = keepPagesInUse(cafe, [R.khata, R.bookings])!
    expect(kept.groups[0].items.at(-1)).toEqual({ to: R.khata, state: 'show' })
    expect(pagesOf(kept.groups)).toHaveLength(OWNER_NAV.length)
    // Hidden comes back, locked does not, and nothing in use changes nothing.
    const layout = (state: OwnerMenuState) => ({ groups: [{ id: 'h', title: '', items: [{ to: R.dashboard, state: 'show' as const }, { to: R.khata, state }] }] })
    expect(ownerMenuStateFor(R.khata, keepPagesInUse(layout('hide'), [R.khata]))).toBe('show')
    expect(ownerMenuStateFor(R.khata, keepPagesInUse(layout('lock'), [R.khata]))).toBe('lock')
    expect(keepPagesInUse(cafe, [])).toBe(cafe)
  })

  it('gives a shop its category menu, others the menu for all', () => {
    const all = [{ id: 'home', title: '', items: [{ to: R.reels, state: 'hide' as const }] }]
    const food = [{ id: 'home', title: '', items: [{ to: R.quickOrder, state: 'show' as const }] }]
    const layout = { groups: all, sets: [{ id: 'f', name: 'Food', categories: ['restaurant', 'hotel'], groups: food }] }
    expect(layoutForCategory(layout, 'hotel')).toEqual({ layout: { groups: food }, fromCategory: true })
    expect(layoutForCategory(layout, 'salon')).toEqual({ layout: { groups: all }, fromCategory: false })
    expect(layoutForCategory(null, 'hotel').layout).toBeNull()
  })
})
