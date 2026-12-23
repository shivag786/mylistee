import { ClipboardList, LayoutDashboard, LayoutGrid, Megaphone, Package, ReceiptIndianRupee, Wallet } from 'lucide-react'
import type { TabBarItem } from '@/components/navigation/TabBar'
import { ROUTES } from '@/constants/routes'
import type { ArrangedNavGroup, ArrangedNavItem } from '@/features/owner/ownerMenuLayout'

const R = ROUTES.owner

/** The six pages a shop opens every day, under plain names. The rest is in More. */
const DAILY: Pick<ArrangedNavItem, 'to' | 'label' | 'icon'>[] = [
  { to: R.dashboard, label: 'Home', icon: LayoutDashboard },
  { to: R.quickOrder, label: 'New bill', icon: ReceiptIndianRupee },
  { to: R.orders, label: 'Orders', icon: ClipboardList },
  { to: R.products, label: 'Menu items', icon: Package },
  { to: R.growSales, label: 'Grow', icon: Megaphone },
  { to: R.cash, label: 'Money', icon: Wallet },
]

/** Which daily pages get a bottom tab on a phone, best first. */
const TAB_ORDER = [R.dashboard, R.quickOrder, R.pos, R.orders, R.growSales, R.products, R.cash]
const TABS = 4

export interface ShortMenu {
  /** The six daily pages this shop has. */
  daily: ArrangedNavItem[]
  /** Pages the owner starred, in the menu's own order. */
  starred: ArrangedNavItem[]
  /** Everything else (starred pages too), under the admin's headings. */
  more: ArrangedNavGroup[]
}

/**
 * Splits the shop's menu into the daily pages and the rest. The admin's Menu
 * position still decides which pages exist, which are locked, and the headings.
 * Billing has one place: POS is offered only where Quick order is not.
 */
export function shortMenu(groups: ArrangedNavGroup[], stars: string[]): ShortMenu {
  const open = new Map(groups.flatMap((g) => g.items).filter((i) => !i.locked).map((i) => [i.to, i]))
  const hasQuickOrder = open.has(R.quickOrder)
  const daily = DAILY.flatMap((d) => {
    const item = open.get(d.to) ?? (d.to === R.quickOrder ? open.get(R.pos) : undefined)
    return item ? [{ ...item, label: d.label, icon: d.icon }] : []
  })
  const taken = new Set(daily.map((i) => i.to))
  if (hasQuickOrder) taken.add(R.pos)
  const more = groups
    .map((g) => ({ ...g, title: g.title || 'General', items: g.items.filter((i) => !taken.has(i.to)) }))
    .filter((g) => g.items.length > 0)
  const starred = more.flatMap((g) => g.items).filter((i) => !i.locked && stars.includes(i.to))
  return { daily, starred, more }
}

/** The phone's bottom bar: up to four daily pages, then More (lit on every other page). */
export function bottomTabs({ daily, more }: ShortMenu): TabBarItem[] {
  const tabs = TAB_ORDER.flatMap((to) => daily.find((i) => i.to === to) ?? []).slice(0, TABS)
  const rest = [...daily.filter((i) => !tabs.includes(i)), ...more.flatMap((g) => g.items)]
  return [
    ...tabs.map(({ to, label, icon }) => ({ to, label, icon })),
    { to: R.more, label: 'More', icon: LayoutGrid, also: rest.map((i) => i.to) },
  ]
}
