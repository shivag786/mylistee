import { ROUTES } from '@/constants/routes'
import type { ArrangedNavGroup } from '@/features/owner/ownerMenuLayout'

/**
 * Menu presets: the pages a restaurant, a cafe or a bakery uses every day,
 * in the order they use them. Everything else the shop may see stays one
 * tap away under "More tools". Admin rules (hidden / locked pages) still
 * apply first; a preset only reorders and folds.
 */
export type MenuPreset = 'restaurant' | 'cafe' | 'bakery' | 'all'
export type MenuPresetChoice = 'auto' | MenuPreset

const R = ROUTES.owner

const PRESETS: Record<Exclude<MenuPreset, 'all'>, { title: string; items: string[] }[]> = {
  restaurant: [
    { title: '', items: [R.dashboard, R.quickOrder, R.orders, R.bookings, R.cash, R.khata] },
    { title: 'Menu', items: [R.products, R.combos, R.rawStock] },
    { title: 'Customers', items: [R.customers, R.rewards, R.whatsapp] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
  cafe: [
    { title: '', items: [R.dashboard, R.pos, R.orders, R.cash] },
    { title: 'Menu', items: [R.products, R.combos] },
    { title: 'Customers', items: [R.customers, R.rewards, R.loyalty, R.offers] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
  bakery: [
    { title: '', items: [R.dashboard, R.cakes, R.pos, R.orders, R.cash] },
    { title: 'Menu', items: [R.products, R.rawStock] },
    { title: 'Customers', items: [R.khata, R.customers, R.rewards, R.whatsapp] },
    { title: 'Reports', items: [R.reports] },
    { title: 'Account', items: [R.tables, R.staff, R.profile, R.settings] },
  ],
}

export const PRESET_LABELS: Record<MenuPreset, string> = {
  restaurant: 'Restaurant',
  cafe: 'Cafe / fast food',
  bakery: 'Bakery / sweets',
  all: 'Show every menu',
}

/** The preset that fits the shop's category; other kinds of shop see every menu. */
export function presetForCategory(slug: string | null | undefined): MenuPreset {
  switch (slug) {
    case 'restaurant':
    case 'hotel':
    case 'food-zone':
      return 'restaurant'
    case 'cafe':
    case 'fast-food':
    case 'tea-stall':
    case 'juice-shop':
    case 'paan-shop':
      return 'cafe'
    case 'bakery':
    case 'sweet-shop':
      return 'bakery'
    default:
      return 'all'
  }
}

const KEY = 'listee.menuPreset'

export function loadPresetChoice(): MenuPresetChoice {
  try {
    const v = localStorage.getItem(KEY)
    return v === 'restaurant' || v === 'cafe' || v === 'bakery' || v === 'all' ? v : 'auto'
  } catch {
    return 'auto'
  }
}

export function savePresetChoice(choice: MenuPresetChoice): void {
  try {
    if (choice === 'auto') localStorage.removeItem(KEY)
    else localStorage.setItem(KEY, choice)
  } catch {
    // Private mode: this visit only.
  }
}

/** The sidebar as the preset arranges it, with the rest folded under "More tools". */
export function applyMenuPreset(groups: ArrangedNavGroup[], preset: MenuPreset): ArrangedNavGroup[] {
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
