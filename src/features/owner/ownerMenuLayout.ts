import { ROUTES } from '@/constants/routes'
import { menuTemplate } from '@/features/owner/menuTemplates'
import { OWNER_NAV, type OwnerNavItem } from '@/features/owner/ownerNav'

/**
 * Menu position (admin → vendor web sidebar). The admin arranges headings and
 * the pages under them, and marks each page shown, kept under "More tools",
 * hidden or shown locked.
 * Pages the saved layout does not know (added later) keep their built-in
 * heading, so a new page never goes missing.
 */
export type OwnerMenuState = 'show' | 'more' | 'hide' | 'lock'

export interface OwnerMenuLayoutItem {
  to: string
  state: OwnerMenuState
}

export interface OwnerMenuLayoutGroup {
  id: string
  /** Heading text; '' = no heading (like the top Home block). */
  title: string
  items: OwnerMenuLayoutItem[]
}

/** A menu for shops of some categories (admin → Menu position → category menu). */
export interface OwnerMenuSet {
  id: string
  name: string
  /** Business category slugs; one category is in one set at most. */
  categories: string[]
  groups: OwnerMenuLayoutGroup[]
}

export interface OwnerMenuLayout {
  groups: OwnerMenuLayoutGroup[]
  /** Category menus; shops of other categories get `groups`. */
  sets?: OwnerMenuSet[]
}

/**
 * The menu a shop of category `slug` gets: its category menu when the admin
 * made one, else the menu for every shop. `fromCategory` says which.
 */
export function layoutForCategory(
  layout: OwnerMenuLayout | null | undefined,
  slug: string | null | undefined,
): { layout: OwnerMenuLayout | null; fromCategory: boolean } {
  if (!layout) return { layout: null, fromCategory: false }
  const set = slug ? layout.sets?.find((s) => s.categories.includes(slug)) : undefined
  if (set) return { layout: { groups: set.groups }, fromCategory: true }
  return { layout: { groups: layout.groups ?? [] }, fromCategory: false }
}

export interface ArrangedNavItem extends OwnerNavItem {
  locked: boolean
}

export interface ArrangedNavGroup {
  id: string
  title: string
  items: ArrangedNavItem[]
  /** Shown closed until tapped ("More tools"). */
  folded?: boolean
}

/**
 * A shop cannot work without these: they can be moved, never hidden or locked
 * (the server keeps the same list).
 */
export const ALWAYS_SHOWN: readonly string[] = [
  ROUTES.owner.dashboard,
  ROUTES.owner.quickOrder,
  ROUTES.owner.orders,
  ROUTES.owner.products,
  ROUTES.owner.profile,
  ROUTES.owner.settings,
]

/** The heading whose pages stay folded in one line at the end of the menu. */
export const MORE_TOOLS = 'more-tools'

export function groupIdOf(group: string): string {
  return group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group'
}

/** The short menu as a layout (what vendors see with nothing saved). */
export function defaultOwnerMenu(): OwnerMenuLayout {
  return completeOwnerMenu({ groups: menuTemplate('every') })
}

/** Every page under its built-in heading: where a page the saved layout does not know goes. */
function placeMissing(groups: OwnerMenuLayoutGroup[], placed: Set<string>) {
  for (const item of OWNER_NAV) {
    if (placed.has(item.to)) continue
    const id = groupIdOf(item.group)
    let group = groups.find((g) => g.id === id)
    if (!group) {
      group = { id, title: item.group === 'Home' ? '' : item.group, items: [] }
      groups.push(group)
    }
    group.items.push({ to: item.to, state: 'show' })
  }
}

/**
 * A saved layout completed with every page it misses, in the built-in place:
 * the editor and the sidebar both start from this.
 */
export function completeOwnerMenu(layout: OwnerMenuLayout | null | undefined): OwnerMenuLayout {
  if (!layout?.groups?.length) return defaultOwnerMenu()
  const known = new Set(OWNER_NAV.map((i) => i.to))
  const placed = new Set<string>()
  const groups: OwnerMenuLayoutGroup[] = layout.groups.map((g) => ({
    id: g.id,
    title: g.title ?? '',
    items: g.items.filter((i) => {
      if (!known.has(i.to) || placed.has(i.to)) return false
      placed.add(i.to)
      return true
    }),
  }))
  placeMissing(groups, placed)
  return {
    groups: groups.map((g) => ({
      ...g,
      items: g.items.map((i) => (ALWAYS_SHOWN.includes(i.to) ? { ...i, state: 'show' as const } : i)),
    })),
  }
}

/**
 * Pages the shop already works with (khata with dues, booked tables…) come out
 * of "More tools" or hiding and stand with its daily pages. A locked page stays
 * locked.
 */
export function keepPagesInUse(layout: OwnerMenuLayout | null, inUse: string[] | undefined): OwnerMenuLayout | null {
  if (!inUse?.length) return layout
  const { groups } = completeOwnerMenu(layout)
  const out = groups.flatMap((g) => g.items).filter((i) => inUse.includes(i.to) && (i.state === 'more' || i.state === 'hide'))
  if (!out.length) return layout
  const moved = new Set(out.map((i) => i.to))
  return {
    groups: groups.map((g) => ({
      ...g,
      items: [
        ...g.items.filter((i) => !moved.has(i.to)),
        ...(g.items.some((i) => i.to === ROUTES.owner.dashboard) ? out.map((i) => ({ to: i.to, state: 'show' as const })) : []),
      ],
    })),
  }
}

/**
 * The vendor's sidebar: `nav` is what this shop may see at all (module flags,
 * cakes availability); the layout orders, regroups, hides and locks it. "More
 * tools" pages come last, folded, wherever the admin keeps them.
 */
export function arrangeOwnerNav(nav: OwnerNavItem[], layout: OwnerMenuLayout | null | undefined): ArrangedNavGroup[] {
  const byPath = new Map(nav.map((i) => [i.to, i]))
  const { groups } = completeOwnerMenu(layout)
  const pick = (items: OwnerMenuLayoutItem[]) =>
    items.flatMap((i) => {
      const item = byPath.get(i.to)
      return item ? [{ ...item, locked: i.state === 'lock' }] : []
    })
  const inTools = (g: OwnerMenuLayoutGroup, i: OwnerMenuLayoutItem) => g.id === MORE_TOOLS || i.state === 'more'
  const shown = groups.map((g) => ({ ...g, items: g.items.filter((i) => i.state !== 'hide') }))
  const tools = shown.flatMap((g) => pick(g.items.filter((i) => inTools(g, i))))
  return [
    ...shown.map((g) => ({ id: g.id, title: g.title, items: pick(g.items.filter((i) => !inTools(g, i))) })),
    { id: MORE_TOOLS, title: shown.find((g) => g.id === MORE_TOOLS)?.title || 'More tools', items: tools, folded: true },
  ].filter((g) => g.items.length > 0)
}

/** Hidden or locked state of the page at `pathname` (sub-pages follow their parent). */
export function ownerMenuStateFor(pathname: string, layout: OwnerMenuLayout | null | undefined): OwnerMenuState {
  if (!layout?.groups?.length) return 'show'
  let best: OwnerMenuLayoutItem | null = null
  for (const g of layout.groups) {
    for (const i of g.items) {
      if (pathname === i.to || pathname.startsWith(`${i.to}/`)) {
        if (!best || i.to.length > best.to.length) best = i
      }
    }
  }
  return !best || ALWAYS_SHOWN.includes(best.to) ? 'show' : best.state
}
