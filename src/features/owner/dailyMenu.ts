import { ClipboardList, LayoutDashboard, LayoutGrid, Megaphone, Package, ReceiptIndianRupee, Wallet } from 'lucide-react'
import type { TabBarItem } from '@/components/navigation/TabBar'
import { ROUTES } from '@/constants/routes'
import { MORE_TOOLS, type ArrangedNavGroup, type ArrangedNavItem } from '@/features/owner/ownerMenuLayout'

const R = ROUTES.owner

/** The six pages a shop opens every day, under plain names. The rest is in More. */
const DAILY: Pick<ArrangedNavItem, 'to' | 'label' | 'icon'>[] = [
  { to: R.dashboard, label: 'Home', icon: LayoutDashboard },
  { to: R.quickOrder, label: 'New bill', icon: ReceiptIndianRupee },
  { to: R.orders, label: 'Orders', icon: ClipboardList },
  { to: R.products, label: 'Menu', icon: Package },
  { to: R.growSales, label: 'Grow', icon: Megaphone },
  { to: R.cash, label: 'Money', icon: Wallet },
]

/** Which daily pages get a bottom tab on a phone, best first. */
const TAB_ORDER = [R.dashboard, R.quickOrder, R.pos, R.orders, R.products, R.growSales, R.cash]
const TABS = 4

/** Pages that open from inside another page, so the menu does not list them again. */
const INSIDE: Record<string, string[]> = {
  [R.products]: [R.combos],
  [R.growSales]: [R.games, R.offers, R.customerOffers, R.rewards],
  [R.cash]: [R.reports, R.listeePay, R.payouts],
  [R.profile]: [R.gst],
  [R.settings]: [R.staff, R.subscription],
}

export interface ShortMenu {
  /** The daily pages this shop has, and those of its kind of shop (a bakery's custom cakes). */
  daily: ArrangedNavItem[]
  /** Pages the owner starred, in the menu's own order. */
  starred: ArrangedNavItem[]
  /** Everything else (starred pages too), under the admin's headings; "More tools" folded. */
  more: ArrangedNavGroup[]
  /** The pages that open from inside a page, by that page's path. */
  inside: Record<string, ArrangedNavItem[]>
}

/**
 * Splits the shop's menu into the daily pages and the rest. The admin's Menu
 * position still decides which pages exist, which are locked, and the headings;
 * a page put in the same block as Home is a daily page too, in the order given
 * there. Billing has one place: POS is offered only where Quick order is not.
 */
export function shortMenu(groups: ArrangedNavGroup[], stars: string[]): ShortMenu {
  const open = new Map(groups.flatMap((g) => g.items).filter((i) => !i.locked).map((i) => [i.to, i]))
  const hasQuickOrder = open.has(R.quickOrder)
  const known = DAILY.flatMap((d) => {
    const item = open.get(d.to) ?? (d.to === R.quickOrder ? open.get(R.pos) : undefined)
    return item ? [{ ...item, label: d.label, icon: d.icon }] : []
  })
  const home = groups.find((g) => g.items.some((i) => i.to === R.dashboard))?.items.filter((i) => !i.locked) ?? []
  const place = new Map(home.map((i, n) => [i.to, n]))
  const isKnown = new Set([...known.map((i) => i.to), ...(hasQuickOrder ? [R.pos] : [])])
  const daily = [...known, ...home.filter((i) => !isKnown.has(i.to))].sort(
    (a, b) => (place.get(a.to) ?? home.length) - (place.get(b.to) ?? home.length),
  )

  const tools = new Set(groups.find((g) => g.id === MORE_TOOLS)?.items.map((i) => i.to))
  const inside: Record<string, ArrangedNavItem[]> = {}
  for (const [page, children] of Object.entries(INSIDE)) {
    if (!open.has(page)) continue
    const found = children.flatMap((to) => (tools.has(to) || daily.some((d) => d.to === to) ? [] : (open.get(to) ?? [])))
    if (found.length) inside[page] = found
  }

  const taken = new Set([...isKnown, ...daily.map((i) => i.to), ...Object.values(inside).flatMap((list) => list.map((i) => i.to))])
  const more = groups
    .map((g) => ({ ...g, title: g.title || 'General', items: g.items.filter((i) => !taken.has(i.to)) }))
    .filter((g) => g.items.length > 0)
  const starred = more.flatMap((g) => g.items).filter((i) => !i.locked && stars.includes(i.to))
  return { daily, starred, more, inside }
}

/** The phone's bottom bar: up to four daily pages, then More (lit on every other page). */
export function bottomTabs({ daily, more, inside }: ShortMenu): TabBarItem[] {
  const tabs = TAB_ORDER.flatMap((to) => daily.find((i) => i.to === to) ?? []).slice(0, TABS)
  const within = (to: string) => (inside[to] ?? []).map((i) => i.to)
  const rest = [...daily.filter((i) => !tabs.includes(i)), ...more.flatMap((g) => g.items)].flatMap((i) => [i.to, ...within(i.to)])
  return [
    ...tabs.map(({ to, label, icon }) => ({ to, label, icon, also: within(to) })),
    { to: R.more, label: 'More', icon: LayoutGrid, also: rest },
  ]
}
