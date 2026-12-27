import { useState } from 'react'
import { NavLink, useLocation } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import type { ShortMenu } from '@/features/owner/dailyMenu'
import { cn } from '@/utils/cn'

const R = ROUTES.owner

/** The page a row of links stands on, by the name it has beside its neighbours. */
const PARENTS: Record<string, string> = { [R.growSales]: 'Combos & offers', [R.cash]: 'Day close' }
const NAMES: Record<string, string> = { [R.customerOffers]: 'Customer offers', [R.rewards]: 'Coupons' }

/**
 * Grow and Money hold several pages: one row of links on top of each of them,
 * so all are a tap apart and the menu stays short.
 */
export function InsideLinks({ menu }: { menu: ShortMenu }) {
  // Kept as it was opened: the row must not change while its page fades out.
  const [pathname] = useState(useLocation().pathname)
  const parent = Object.keys(PARENTS).find((to) => to === pathname || menu.inside[to]?.some((i) => i.to === pathname))
  const pages = parent && menu.inside[parent]
  if (!parent || !pages) return null

  const chip = (active: boolean) =>
    cn(
      'inline-flex min-h-11 shrink-0 items-center gap-2 whitespace-nowrap rounded-full border px-4 text-caption font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary',
      active ? 'border-primary bg-primary-soft text-primary' : 'border-border-strong bg-surface text-foreground hover:border-primary',
    )

  return (
    <nav aria-label="Pages here" className="-mx-4 mb-5 flex gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
      <NavLink to={parent} end className={({ isActive }) => chip(isActive)}>
        {PARENTS[parent]}
      </NavLink>
      {pages.map(({ to, shortLabel, icon: Icon }) => (
        <NavLink key={to} to={to} end className={({ isActive }) => chip(isActive)}>
          <Icon className="size-4" aria-hidden />
          {NAMES[to] ?? shortLabel}
        </NavLink>
      ))}
    </nav>
  )
}
