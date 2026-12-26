import { ROUTES } from '@/constants/routes'
import type { AuthUser } from '@/features/auth/types'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { toast } from '@/utils/toast'

/** What the owner can tick for a staff member (backend config/staff_permissions.php). */
export type StaffPermission =
  | 'bookings'
  | 'cakes'
  | 'take_orders'
  | 'settle_bills'
  | 'cancel_orders'
  | 'discount'
  | 'kitchen'
  | 'menu'
  | 'inventory'
  | 'cash'
  | 'reports'
  | 'staff'
  | 'marketing'
  | 'alerts'

const R = ROUTES.owner

/**
 * Which pages a staff member may open, and the ticks that open each (any one of
 * them); an empty list is open to every staff member. A page not listed stays
 * with the owner. The server checks every request again, so this only decides
 * what is shown.
 */
const PAGES: Record<string, StaffPermission[]> = {
  [R.dashboard]: [],
  [R.more]: [],
  [R.printer]: [],
  [R.quickOrder]: ['take_orders'],
  [R.pos]: ['take_orders'],
  [R.orders]: ['take_orders', 'settle_bills', 'cancel_orders', 'kitchen'],
  [R.khata]: ['settle_bills'],
  [R.cash]: ['cash'],
  [R.reports]: ['reports', 'cash'],
  [R.analytics]: ['reports'],
  [R.bookings]: ['bookings'],
  [R.cakes]: ['cakes'],
  [R.products]: ['menu'],
  [R.combos]: ['menu'],
  [R.rawStock]: ['inventory'],
  [R.alerts]: ['alerts'],
  [R.customers]: ['marketing'],
  [R.followers]: ['marketing'],
  [R.reviews]: ['marketing'],
  [R.loyalty]: ['marketing'],
  [R.rewards]: ['marketing'],
  [R.offers]: ['marketing'],
  [R.growSales]: ['marketing'],
  [R.games]: ['marketing'],
  [R.redeem]: ['marketing'],
  [R.customerOffers]: ['marketing'],
  [R.notify]: ['marketing'],
  [R.whatsapp]: ['marketing'],
  [R.reels]: ['marketing'],
  [R.qr]: ['marketing'],
}

type Person = Pick<AuthUser, 'role' | 'staff'> | null

export function canDo(user: Person, permission: StaffPermission): boolean {
  if (user?.role !== 'staff') return true
  return user.staff?.permissions.includes(permission) ?? false
}

export function canOpen(user: Person, pathname: string): boolean {
  if (user?.role !== 'staff') return true
  const page = Object.keys(PAGES)
    .filter((p) => pathname === p || pathname.startsWith(`${p}/`))
    .sort((a, b) => b.length - a.length)[0]
  if (!page) return false
  const needs = PAGES[page]
  return needs.length === 0 || needs.some((p) => canDo(user, p))
}

/** Where a staff member starts: billing when they take orders, else the day's summary. */
export function staffHome(user: Person): string {
  return canOpen(user, R.quickOrder) ? R.quickOrder : R.dashboard
}

/** What the person signed in may see and do in the shop's panel. */
export function useAccess() {
  const { user } = useAuth()
  /** Does it when allowed; else says whom to ask. */
  function guard(permission: StaffPermission, act: () => void) {
    if (canDo(user, permission)) act()
    else toast.info('You can’t do this', 'Ask the owner to allow it in Staff.')
  }
  return {
    guard,
    isStaff: user?.role === 'staff',
    can: (permission: StaffPermission) => canDo(user, permission),
    canOpen: (pathname: string) => canOpen(user, pathname),
  }
}
