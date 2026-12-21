import { describe, expect, it } from 'vitest'
import { OWNER_NAV } from '@/features/owner/ownerNav'
import { arrangeOwnerNav } from '@/features/owner/ownerMenuLayout'
import { applyMenuPreset, presetForCategory } from '@/features/owner/menuPresets'
import { ROUTES } from '@/constants/routes'

describe('menu presets', () => {
  const all = arrangeOwnerNav(OWNER_NAV, null)
  const count = (groups: ReturnType<typeof arrangeOwnerNav>) => groups.flatMap((g) => g.items).length

  it('picks the preset from the shop category', () => {
    expect(presetForCategory('restaurant')).toBe('restaurant')
    expect(presetForCategory('fast-food')).toBe('cafe')
    expect(presetForCategory('sweet-shop')).toBe('bakery')
    expect(presetForCategory('salon')).toBe('all')
  })

  it('puts the daily pages first and folds the rest, losing none', () => {
    const groups = applyMenuPreset(all, 'bakery')
    expect(groups[0].items[1].to).toBe(ROUTES.owner.cakes)
    const more = groups[groups.length - 1]
    expect(more.folded).toBe(true)
    expect(more.items.some((i) => i.to === ROUTES.owner.reels)).toBe(true)
    expect(count(groups)).toBe(count(all))
  })

  it('shows every menu as it was for "all"', () => {
    expect(applyMenuPreset(all, 'all')).toBe(all)
  })
})
