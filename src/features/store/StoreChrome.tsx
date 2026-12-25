import { Link, NavLink } from 'react-router-dom'
import { Bell, Store } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { Avatar } from '@/components/ui/avatar'
import { IconButton } from '@/components/ui/icon-button'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useUnreadCount } from '@/features/notifications/hooks/useNotifications'
import { useCustomerHomePath } from '@/features/landing/homeEntry'
import { customerTabs } from '@/components/navigation/customerTabs'
import { cn } from '@/utils/cn'
import type { StoreScope } from './storeScope'

/**
 * Header while the customer is inside a shop — the same whether they came from
 * listee.org or the shop's own link: the shop's logo and name, notifications,
 * account. The bottom tabs (Menu · Orders · Rewards · Explore more) do the rest.
 */
export function StoreAppBar({ scope }: { scope: StoreScope }) {
  const { user } = useAuth()
  const { data: unread = 0 } = useUnreadCount()
  const homePath = useCustomerHomePath()

  return (
    <header className="sticky top-0 z-40 border-b border-border bg-header/95 backdrop-blur">
      <div className="app-container flex h-16 items-center justify-between gap-3">
        <Link to={ROUTES.businessProfile(scope.slug)} className="flex min-w-0 items-center gap-2.5">
          <span className="grid size-10 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface-muted ring-1 ring-border">
            {scope.logoUrl ? (
              <img src={scope.logoUrl} alt="" className="size-full object-cover" />
            ) : (
              <Store className="size-5 text-primary" aria-hidden />
            )}
          </span>
          <span className="truncate text-body-lg font-bold text-foreground">{scope.name}</span>
        </Link>
        <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
          {/* Laptops: the bottom tabs are phone-only, so the same four sit here. */}
          <nav aria-label="Shop" className="hidden items-center gap-1 lg:flex">
            {customerTabs(scope, homePath).map(({ to, label, end }) => (
              <NavLink
                key={to}
                to={to}
                end={end}
                className={({ isActive }) =>
                  cn(
                    'rounded-full px-4 py-2 text-caption font-semibold transition-colors',
                    isActive ? 'bg-primary-soft text-primary' : 'text-text-secondary hover:bg-surface-muted hover:text-foreground',
                  )
                }
              >
                {label}
              </NavLink>
            ))}
          </nav>
          <IconButton aria-label={unread > 0 ? `Notifications, ${unread} unread` : 'Notifications'} asChild className="relative">
            <Link to={ROUTES.notifications}>
              <Bell aria-hidden />
              {unread > 0 && (
                <span className="absolute right-1.5 top-1.5 grid min-w-4 place-items-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-primary-foreground ring-2 ring-header">
                  {unread > 9 ? '9+' : unread}
                </span>
              )}
            </Link>
          </IconButton>
          <Link to={ROUTES.more} aria-label="Explore more" className="shrink-0">
            <Avatar name={user?.name ?? 'Guest'} src={user?.photoUrl} size="md" />
          </Link>
        </div>
      </div>
    </header>
  )
}
