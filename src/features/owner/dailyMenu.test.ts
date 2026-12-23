import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { bottomTabs, shortMenu } from '@/features/owner/dailyMenu'
import { arrangeOwnerNav } from '@/features/owner/ownerMenuLayout'
import { OWNER_NAV } from '@/features/owner/ownerNav'

const R = ROUTES.owner
const page = (to: string, state: 'show' | 'hide' | 'lock') => ({ groups: [{ id: 'x', title: 'X', items: [{ to, state }] }] })

describe('short menu', () => {
  it('has six daily pages and loses no other page', () => {
    const { daily, more } = shortMenu(arrangeOwnerNav(OWNER_NAV, null), [])
    expect(daily.map((i) => i.label)).toEqual(['Home', 'New bill', 'Orders', 'Menu items', 'Grow', 'Money'])
    // Every page once; POS is the only one left out, as Quick order does its work.
    const all = [...daily, ...more.flatMap((g) => g.items)].map((i) => i.to)
    expect(new Set(all).size).toBe(all.length)
    expect(OWNER_NAV.map((i) => i.to).filter((to) => !all.includes(to))).toEqual([R.pos])
  })

  it('respects pages the admin hid or locked', () => {
    const hidden = shortMenu(arrangeOwnerNav(OWNER_NAV, page(R.growSales, 'hide')), [])
    expect(hidden.daily.map((i) => i.to)).not.toContain(R.growSales)
    expect(bottomTabs(hidden).map((t) => t.label)).toEqual(['Home', 'New bill', 'Orders', 'Menu items', 'More'])

    const locked = shortMenu(arrangeOwnerNav(OWNER_NAV, page(R.cash, 'lock')), [R.cash])
    expect(locked.daily.map((i) => i.to)).not.toContain(R.cash)
    expect(locked.more.flatMap((g) => g.items).find((i) => i.to === R.cash)?.locked).toBe(true)
    expect(locked.starred).toEqual([])
  })

  it('bills in POS when the admin hid Quick order', () => {
    const { daily } = shortMenu(arrangeOwnerNav(OWNER_NAV, page(R.quickOrder, 'hide')), [])
    expect(daily[1]).toMatchObject({ to: R.pos, label: 'New bill' })
  })

  it('keeps starred pages in More and lights the More tab for them', () => {
    const menu = shortMenu(arrangeOwnerNav(OWNER_NAV, null), [R.cakes])
    expect(menu.starred.map((i) => i.to)).toEqual([R.cakes])
    expect(menu.more.flatMap((g) => g.items).some((i) => i.to === R.cakes)).toBe(true)
    expect(bottomTabs(menu).at(-1)?.also).toEqual(expect.arrayContaining([R.cakes, R.cash, R.products]))
  })
})
