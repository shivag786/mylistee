import { describe, expect, it } from 'vitest'
import { ROUTES } from '@/constants/routes'
import { OWNER_NAV } from '@/features/owner/ownerNav'
import { arrangeOwnerNav, completeOwnerMenu, defaultOwnerMenu, layoutForCategory, ownerMenuStateFor } from '@/features/owner/ownerMenuLayout'
import { presetLayoutGroups } from '@/features/owner/menuPresets'

describe('owner menu layout', () => {
  it('keeps the built-in sidebar when nothing is saved', () => {
    const groups = arrangeOwnerNav(OWNER_NAV, null)
    expect(groups.map((g) => g.title)).toEqual(defaultOwnerMenu().groups.map((g) => g.title))
    expect(groups.flatMap((g) => g.items).length).toBe(OWNER_NAV.length)
  })

  it('moves, hides and locks pages; new pages keep their place', () => {
    const layout = {
      groups: [
        { id: 'money', title: 'Money', items: [{ to: ROUTES.owner.cash, state: 'show' as const }, { to: ROUTES.owner.khata, state: 'lock' as const }] },
        { id: 'home', title: '', items: [{ to: ROUTES.owner.dashboard, state: 'hide' as const }, { to: ROUTES.owner.reels, state: 'hide' as const }] },
      ],
    }
    const groups = arrangeOwnerNav(OWNER_NAV, layout)
    expect(groups[0].title).toBe('Money')
    expect(groups[0].items.map((i) => [i.to, i.locked])).toEqual([[ROUTES.owner.cash, false], [ROUTES.owner.khata, true]])
    // Dashboard can never be hidden; Reels is gone.
    expect(groups[1].items[0].to).toBe(ROUTES.owner.dashboard)
    const all = groups.flatMap((g) => g.items.map((i) => i.to))
    expect(all).not.toContain(ROUTES.owner.reels)
    expect(all).toContain(ROUTES.owner.orders)
    expect(completeOwnerMenu(layout).groups.flatMap((g) => g.items).length).toBe(OWNER_NAV.length)

    expect(ownerMenuStateFor(`${ROUTES.owner.khata}/x`, layout)).toBe('lock')
    expect(ownerMenuStateFor(ROUTES.owner.reels, layout)).toBe('hide')
    expect(ownerMenuStateFor(ROUTES.owner.dashboard, layout)).toBe('show')
  })

  it('gives a shop its category menu, others the menu for all', () => {
    const all = [{ id: 'home', title: '', items: [{ to: ROUTES.owner.reels, state: 'hide' as const }] }]
    const food = [{ id: 'home', title: '', items: [{ to: ROUTES.owner.quickOrder, state: 'show' as const }] }]
    const layout = { groups: all, sets: [{ id: 'f', name: 'Food', categories: ['restaurant', 'hotel'], groups: food }] }
    expect(layoutForCategory(layout, 'hotel')).toEqual({ layout: { groups: food }, fromCategory: true })
    expect(layoutForCategory(layout, 'salon')).toEqual({ layout: { groups: all }, fromCategory: false })
    expect(layoutForCategory(null, 'hotel').layout).toBeNull()
  })

  it('turns a preset into a full menu with More tools folded', () => {
    const groups = presetLayoutGroups('bakery')
    expect(groups[0].items[1].to).toBe(ROUTES.owner.cakes)
    const arranged = arrangeOwnerNav(OWNER_NAV, { groups })
    expect(arranged.find((g) => g.id === 'more-tools')?.folded).toBe(true)
    expect(arranged.flatMap((g) => g.items)).toHaveLength(OWNER_NAV.length)
  })
})
