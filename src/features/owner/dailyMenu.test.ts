import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { bottomTabs, shortMenu } from '@/features/owner/dailyMenu'
import { menuTemplate, type MenuTemplateId } from '@/features/owner/menuTemplates'
import { arrangeOwnerNav, type OwnerMenuState } from '@/features/owner/ownerMenuLayout'
import { OWNER_NAV } from '@/features/owner/ownerNav'

const R = ROUTES.owner
const page = (to: string, state: OwnerMenuState) => ({ groups: [{ id: 'x', title: 'X', items: [{ to, state }] }] })
const menuOf = (id: MenuTemplateId, stars: string[] = []) => shortMenu(arrangeOwnerNav(OWNER_NAV, { groups: menuTemplate(id) }), stars)
const labels = (items: { label: string }[]) => items.map((i) => i.label)

describe('short menu', () => {
  it('has six daily pages and loses no page', () => {
    const { daily, more, inside } = menuOf('every')
    expect(labels(daily)).toEqual(['Home', 'New bill', 'Orders', 'Menu', 'Grow', 'Money'])
    const all = [...daily, ...Object.values(inside).flat(), ...more.flatMap((g) => g.items)].map((i) => i.to)
    expect(new Set(all).size).toBe(all.length)
    const hidden = menuTemplate('every').flatMap((g) => g.items).filter((i) => i.state === 'hide').map((i) => i.to)
    expect(OWNER_NAV.map((i) => i.to).filter((to) => !all.includes(to)).sort()).toEqual(hidden.sort())
  })

  it('leaves four pages in More, with the tools folded at the end', () => {
    const { more } = menuOf('every')
    expect(more.map((g) => [g.title, g.items.length])).toEqual([['Customers', 2], ['Shop and account', 2], ['More tools', 11]])
    expect(more.at(-1)?.folded).toBe(true)
  })

  it('puts custom cakes right after Home for a bakery, and khata last for a tea stall', () => {
    expect(labels(menuOf('bakery').daily).slice(0, 3)).toEqual(['Home', 'Custom cakes', 'New bill'])
    expect(labels(menuOf('counter').daily).at(-1)).toBe('Khata (udhaar)')
    // The phone's bar is the same for every shop.
    expect(labels(bottomTabs(menuOf('bakery')))).toEqual(['Home', 'New bill', 'Orders', 'Menu', 'More'])
  })

  it('respects pages the admin hid or locked', () => {
    const hidden = shortMenu(arrangeOwnerNav(OWNER_NAV, page(R.growSales, 'hide')), [])
    expect(hidden.daily.map((i) => i.to)).not.toContain(R.growSales)
    // Without Grow, its pages stand in More.
    expect(hidden.more.flatMap((g) => g.items).map((i) => i.to)).toContain(R.games)

    const locked = shortMenu(arrangeOwnerNav(OWNER_NAV, page(R.cash, 'lock')), [R.cash])
    expect(locked.daily.map((i) => i.to)).not.toContain(R.cash)
    expect(locked.more.flatMap((g) => g.items).find((i) => i.to === R.cash)?.locked).toBe(true)
    expect(locked.starred).toEqual([])
  })

  it('bills in POS where there is no Quick order', () => {
    const nav = OWNER_NAV.filter((i) => i.to !== R.quickOrder)
    const { daily } = shortMenu(arrangeOwnerNav(nav, page(R.pos, 'show')), [])
    expect(daily.find((i) => i.label === 'New bill')?.to).toBe(R.pos)
  })

  it('keeps starred pages in More and lights the right tab for the pages inside', () => {
    const menu = menuOf('every', [R.cakes])
    expect(menu.starred.map((i) => i.to)).toEqual([R.cakes])
    expect(menu.more.flatMap((g) => g.items).some((i) => i.to === R.cakes)).toBe(true)
    const tabs = bottomTabs(menu)
    expect(tabs.find((t) => t.to === R.products)?.also).toEqual([R.combos])
    expect(tabs.at(-1)?.also).toEqual(expect.arrayContaining([R.cakes, R.cash, R.reports, R.gst]))
  })
})
