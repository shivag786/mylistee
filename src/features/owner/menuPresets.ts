import { ROUTES } from '@/constants/routes'
import {
  arrangeOwnerNav,
  type ArrangedNavGroup,
  type OwnerMenuLayoutGroup,
} from '@/features/owner/ownerMenuLayout'
import { OWNER_NAV } from '@/features/owner/ownerNav'

/**
 * Menu templates for the admin's category menus (Menu position → Start from):
 * the pages a restaurant, a cafe or a bakery uses every day, in that order,
 * and everything else under "More tools". Vendors do not choose these.
 */
export type MenuPreset = 'restaurant' | 'cafe' | 'bakery' | 'all'

const R = ROUTES.owner

const PRESETS: Record<Exclude<MenuPreset, 'all'>, { title: string; items: string[] }[]> = {
  restaurant: [
    { title: '', items: [R.dashboard, R.quickOrder, R.orders, R.printer, R.bookings, R.cash, R.khata] },
    { title: 'Menu', items: [R.products, R.combos, R.rawStock] },
    { title: 'Customers', items: [R.customers, R.rewards, R.whatsapp] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
  cafe: [
    { title: '', items: [R.dashboard, R.pos, R.orders, R.printer, R.cash] },
    { title: 'Menu', items: [R.products, R.combos] },
    { title: 'Customers', items: [R.customers, R.rewards, R.loyalty, R.offers] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
  bakery: [
    { title: '', items: [R.dashboard, R.cakes, R.pos, R.orders, R.printer, R.cash] },
    { title: 'Menu', items: [R.products, R.rawStock] },
    { title: 'Customers', items: [R.khata, R.customers, R.rewards, R.whatsapp] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
}

/** The sidebar as the preset arranges it, with the rest folded under "More tools". */
export function applyMenuPreset(
  groups: ArrangedNavGroup[],
  preset: MenuPreset,
): ArrangedNavGroup[] {
  if (preset === 'all') return groups
  const items = groups.flatMap((g) => g.items)
  const byPath = new Map(items.map((i) => [i.to, i]))
  const used = new Set<string>()
  const main: ArrangedNavGroup[] = PRESETS[preset].map((g, n) => ({
    id: `preset-${n}`,
    title: g.title,
    items: g.items.flatMap((to) => {
      const item = byPath.get(to)
      if (!item || used.has(to)) return []
      used.add(to)
      return [item]
    }),
  }))
  const rest = items.filter((i) => !used.has(i.to))
  return [
    ...main.filter((g) => g.items.length > 0),
    ...(rest.length ? [{ id: 'more-tools', title: 'More tools', items: rest, folded: true }] : []),
  ]
}

/** A preset as an admin menu layout: a starting point for a category menu. */
export function presetLayoutGroups(preset: Exclude<MenuPreset, 'all'>): OwnerMenuLayoutGroup[] {
  return applyMenuPreset(arrangeOwnerNav(OWNER_NAV, null), preset).map((g) => ({
    id: g.id,
    title: g.title,
    items: g.items.map((i) => ({ to: i.to, state: 'show' as const })),
  }))
}
