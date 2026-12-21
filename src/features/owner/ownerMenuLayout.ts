import { ROUTES } from '@/constants/routes'
import { OWNER_NAV, type OwnerNavItem } from '@/features/owner/ownerNav'

/**
 * Menu position (admin → vendor web sidebar). The admin arranges headings and
 * the pages under them, and marks each page shown, hidden or shown locked.
 * Pages the saved layout does not know (added later) keep their built-in
 * heading, so a new page never goes missing.
 */
export type OwnerMenuState = 'show' | 'hide' | 'lock'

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

export interface OwnerMenuLayout {
  groups: OwnerMenuLayoutGroup[]
}

export interface ArrangedNavItem extends OwnerNavItem {
  locked: boolean
}

export interface ArrangedNavGroup {
  id: string
  title: string
  items: ArrangedNavItem[]
  /** Shown closed until tapped ("More tools" under a menu preset). */
  folded?: boolean
}

/** The dashboard is the landing page: it can be moved, never hidden or locked. */
export const ALWAYS_SHOWN = ROUTES.owner.dashboard

export function groupIdOf(group: string): string {
  return group.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'group'
}

/** The built-in sidebar as a layout (what vendors see with nothing saved). */
export function defaultOwnerMenu(): OwnerMenuLayout {
  const groups: OwnerMenuLayoutGroup[] = []
  for (const item of OWNER_NAV) {
    const id = groupIdOf(item.group)
    let group = groups.find((g) => g.id === id)
    if (!group) {
      group = { id, title: item.group === 'Home' ? '' : item.group, items: [] }
      groups.push(group)
    }
    group.items.push({ to: item.to, state: 'show' })
  }
  return { groups }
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
  for (const g of groups) {
    for (const i of g.items) if (i.to === ALWAYS_SHOWN) i.state = 'show'
  }
  return { groups }
}

/**
 * The vendor's sidebar: `nav` is what this shop may see at all (module flags,
 * cakes availability); the layout orders, regroups, hides and locks it.
 */
export function arrangeOwnerNav(nav: OwnerNavItem[], layout: OwnerMenuLayout | null | undefined): ArrangedNavGroup[] {
  const byPath = new Map(nav.map((i) => [i.to, i]))
  return completeOwnerMenu(layout)
    .groups.map((g) => ({
      id: g.id,
      title: g.title,
      items: g.items.flatMap((i) => {
        const item = byPath.get(i.to)
        if (!item || i.state === 'hide') return []
        return [{ ...item, locked: i.state === 'lock' }]
      }),
    }))
    .filter((g) => g.items.length > 0)
}

/** Hidden or locked state of the page at `pathname` (sub-pages follow their parent). */
export function ownerMenuStateFor(pathname: string, layout: OwnerMenuLayout | null | undefined): OwnerMenuState {
  if (!layout?.groups?.length) return 'show'
  let best: OwnerMenuLayoutItem | null = null
  for (const g of layout.groups) {
    for (const i of g.items) {
      if (i.to === ALWAYS_SHOWN) continue
      if (pathname === i.to || pathname.startsWith(`${i.to}/`)) {
        if (!best || i.to.length > best.to.length) best = i
      }
    }
  }
  return best?.state ?? 'show'
}
