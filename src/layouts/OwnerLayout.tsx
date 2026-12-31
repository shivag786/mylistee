import { useState } from 'react'
import { Link, NavLink, Navigate, useLocation, useOutlet } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { Clock, LayoutGrid, Lock, LogOut, PanelLeftClose, PanelLeftOpen, Store, UserRound } from 'lucide-react'
import { Logo } from '@/components/icons/Logo'
import { Avatar } from '@/components/ui/avatar'
import { IconButton } from '@/components/ui/icon-button'
import { Spinner } from '@/components/feedback/Spinner'
import { PageTransition } from '@/components/motion/PageTransition'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { OwnerNav } from '@/features/owner/components/OwnerNav'
import { InsideLinks } from '@/features/owner/components/InsideLinks'
import { OrderAlertsWatcher, OrdersPill } from '@/features/owner/components/OrdersPill'
import type { ShortMenu } from '@/features/owner/dailyMenu'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'
import { useAccess } from '@/features/owner/staffAccess'
import { useAppConfig } from '@/hooks/useAppConfig'
import { useOpenPart } from '@/hooks/useOpenPart'
import { usePlanAccess } from '@/features/owner/hooks/usePlanAccess'
import { SuspenseOutlet } from '@/app/PageLoader'
import { StraightPrintSetup } from '@/features/pos/StraightPrintSetup'
import { LegalFooter } from '@/components/navigation/LegalFooter'
import { cn } from '@/utils/cn'

/**
 * App shell for the business owner (document/phase/07). A proper responsive
 * panel: a fixed sidebar with the daily pages on desktop, and a top bar + bottom
 * nav on mobile; every other page is under More. Owners without a business are
 * sent to registration first.
 */
const POS_MENU_KEY = 'listee.posMenu'

export function OwnerLayout() {
  const location = useLocation()
  useOpenPart()
  // POS screens (Dine-in · Pickup · Orders, POS billing): the sidebar starts hidden for
  // room; the owner's own choice (Show / Hide menu) is remembered.
  const isPos = [ROUTES.owner.quickOrder, ROUTES.owner.pos, ROUTES.owner.orders].some((p) => location.pathname.startsWith(p))
  const isBilling = [ROUTES.owner.quickOrder, ROUTES.owner.pos].some((p) => location.pathname.startsWith(p))
  const [posMenuHidden, setPosMenuHidden] = useState(() => localStorage.getItem(POS_MENU_KEY) !== 'shown')
  const hideMenu = isPos && posMenuHidden
  function toggleMenu() {
    const next = !posMenuHidden
    setPosMenuHidden(next)
    localStorage.setItem(POS_MENU_KEY, next ? 'hidden' : 'shown')
  }
  const { user, signOut } = useAuth()
  const { isStaff, canOpen } = useAccess()
  // Order screens for those who may see orders; a cook's or helper's sign-in never asks for them.
  const seesOrders = canOpen(ROUTES.owner.orders)
  const { data: business, isLoading, isError } = useOwnerBusiness()
  const { data: config } = useAppConfig()
  const { pageState, ...menu } = useOwnerMenu()
  // "Listee for Business": a dark sidebar/top bar when the admin set a panel colour.
  const darkPanel = Boolean(config?.theme?.business)

  async function handleSignOut() {
    await signOut().catch(() => undefined)
    // Back to the main website (listee.org), not the login page: a full load,
    // so the sign-in guard cannot catch the empty session first. A shop's
    // computer goes to the staff sign-in, ready for the next person.
    window.location.replace(isStaff ? ROUTES.staffLogin : ROUTES.home)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-dvh items-center justify-center bg-background">
        <Spinner size={32} label="Loading your business" />
      </div>
    )
  }

  // No business yet → onboarding. (Errors other than 404 fall through to the
  // page, which renders its own error state.)
  if (!isError && !business) {
    return <Navigate to={ROUTES.owner.register} replace />
  }

  const businessName = business?.name ?? 'My Business'

  return (
    <div className={cn('flex min-h-dvh flex-col bg-background', isBilling && 'lg:h-dvh', !hideMenu && 'lg:pl-64')}>
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r', !hideMenu && 'lg:flex', PANEL)}>
        <OwnerSidebar
          darkPanel={darkPanel}
          menu={menu}
          businessName={businessName}
          businessLogo={business?.logoUrl}
          userName={user?.name}
          onSignOut={() => void handleSignOut()}
        />
      </aside>

      {/* Mobile top bar */}
      <header className={cn('sticky top-0 z-30 border-b shadow-soft lg:hidden', PANEL)}>
        <div className="app-container flex h-16 items-center justify-between">
          <Link to={ROUTES.owner.dashboard} aria-label="Business dashboard" className="flex items-center gap-2">
            <Logo size={30} />
            <span className="grid min-w-0 leading-tight">
              <span className="max-w-32 truncate text-body font-semibold">{businessName}</span>
              {darkPanel && <span className={cn('text-[10px] font-semibold uppercase tracking-wider', PANEL_MUTED)}>Listee for Business</span>}
            </span>
          </Link>
          <div className="flex items-center gap-2">
            {seesOrders && <OrdersPill />}
            <IconButton aria-label="Sign out" className={PANEL_BUTTON} onClick={() => void handleSignOut()}>
              <LogOut aria-hidden />
            </IconButton>
            <Avatar name={user?.name ?? 'Owner'} src={user?.photoUrl} size="md" />
          </div>
        </div>
      </header>

      {/* Desktop: Orders up here instead of a floating button. */}
      <div className="sticky top-0 z-30 hidden h-12 items-center justify-end gap-2 border-b border-border bg-background/90 px-6 backdrop-blur lg:flex">
        {isPos && (
          <button
            type="button"
            onClick={toggleMenu}
            className="mr-auto inline-flex items-center gap-1.5 rounded-xl border border-border bg-surface px-3 py-1.5 text-caption font-bold text-text-secondary hover:border-primary hover:text-primary"
            title={hideMenu ? 'Show the menu on the left' : 'Hide the menu for more room'}
          >
            {hideMenu ? <PanelLeftOpen className="size-4" aria-hidden /> : <PanelLeftClose className="size-4" aria-hidden />}
            {hideMenu ? 'Show menu' : 'Hide menu'}
          </button>
        )}
        {isStaff && (
          <span className="flex items-center gap-1">
            <span className="inline-flex h-9 items-center gap-1.5 rounded-full bg-primary-soft px-3 text-caption font-bold text-primary">
              <UserRound className="size-4" aria-hidden /> {user?.name}
            </span>
            <button
              type="button"
              onClick={() => void handleSignOut()}
              className="inline-flex h-9 items-center gap-1.5 rounded-full px-3 text-caption font-bold text-text-secondary hover:bg-surface-muted hover:text-danger"
            >
              <LogOut className="size-4" aria-hidden /> Sign out
            </button>
          </span>
        )}
        {seesOrders && <OrdersPill />}
      </div>

      {!isStaff && <PlanEndingBanner />}

      <main id="main-content" className={cn('app-container flex-1 py-5 pb-24', isBilling ? 'max-lg:pt-3 lg:min-h-0 lg:max-w-none! lg:overflow-y-auto lg:px-4! lg:pb-3 lg:pt-0' : 'lg:pb-8', isPos ? 'max-w-none' : 'max-w-5xl')}>
        <AnimatePresence mode="wait">
          <PageTransition key={location.pathname}>
            {pageState === 'show' || pageState === 'more' ? (
              <>
                <InsideLinks menu={menu} />
                <SuspenseOutlet>
                  <FrozenOutlet />
                </SuspenseOutlet>
              </>
            ) : (
              <PageClosed locked={pageState === 'lock'} staff={isStaff} />
            )}
          </PageTransition>
        </AnimatePresence>
      </main>
      <StraightPrintSetup />

      {/* The bill screens end at their own buttons: nothing below to scroll to. */}
      {!isBilling && <LegalFooter />}

      {seesOrders && <OrderAlertsWatcher />}

      <OwnerNav />
    </div>
  )
}

/**
 * The page this transition opened with. While a page fades out it must not
 * render the next page too: that second copy would read and clear the next
 * page's link (Orders → Pickup's ?mode=pickup) before the real one opens.
 */
function FrozenOutlet() {
  const outlet = useOutlet()
  const [page] = useState(outlet)
  return page
}

/**
 * Panel surface: the admin's business colour with readable text (or the plain
 * light look). The fallbacks matter: without them a stylesheet that does not
 * define --business-bg leaves the panel (and the mobile drawer) see-through.
 */
const PANEL =
  'bg-[var(--business-bg,var(--surface))] text-[var(--business-fg,var(--foreground))] border-[color-mix(in_srgb,var(--business-fg,var(--foreground))_12%,transparent)]'
const PANEL_MUTED = 'text-[color-mix(in_srgb,var(--business-fg,var(--foreground))_62%,transparent)]'
const PANEL_HOVER = 'hover:bg-[color-mix(in_srgb,var(--business-fg,var(--foreground))_9%,transparent)]'
const PANEL_BUTTON = cn('text-[var(--business-fg,var(--foreground))]', PANEL_HOVER)

function OwnerSidebar({
  darkPanel,
  menu,
  businessName,
  businessLogo,
  userName,
  onSignOut,
}: {
  darkPanel: boolean
  menu: ShortMenu
  businessName: string
  businessLogo?: string | null
  userName?: string
  onSignOut: () => void
}) {
  const location = useLocation()
  const { isLocked } = usePlanAccess()
  const items = [...menu.daily, ...menu.starred]
  const at = (to: string) => location.pathname === to || location.pathname.startsWith(`${to}/`)
  // A page inside another lights that one; a page without a row of its own lights More.
  const on = (to: string) => at(to) || Boolean(menu.inside[to]?.some((i) => at(i.to)))
  const inMore = at(ROUTES.owner.more) || (!items.some((i) => on(i.to)) && menu.more.some((g) => g.items.some((i) => on(i.to))))
  const row = (active: boolean) =>
    cn(
      'flex min-h-12 items-center gap-3.5 rounded-xl px-3.5 text-body font-semibold transition-colors',
      active
        ? darkPanel
          ? 'bg-gold text-gold-foreground'
          : 'bg-primary-soft text-primary'
        : PANEL_HOVER,
    )

  return (
    <div className="flex h-full flex-col">
      <div className="flex h-16 items-center gap-2.5 border-b border-[inherit] px-4">
        {businessLogo ? (
          <img src={businessLogo} alt="" className="size-9 rounded-lg object-cover" loading="lazy" />
        ) : (
          <span className="grid size-9 place-items-center rounded-lg bg-primary-soft text-primary">
            <Store className="size-5" aria-hidden />
          </span>
        )}
        <span className="grid min-w-0 leading-tight">
          <span className="truncate text-body font-bold">{businessName}</span>
          <span className={cn('text-[10px] font-semibold uppercase tracking-wider', PANEL_MUTED)}>Listee for Business</span>
        </span>
      </div>

      <nav className="flex-1 space-y-1 overflow-y-auto p-3" aria-label="Business">
        {items.map(({ to, label, icon: Icon, module }) => (
          <NavLink key={to} to={to} className={row(on(to))}>
            <Icon className="size-5.5 shrink-0" aria-hidden />
            <span className="flex-1">{label}</span>
            {isLocked(module) && module !== 'whatsapp' && <Lock className="size-3.5 shrink-0 opacity-70" aria-label="Not in your plan" />}
          </NavLink>
        ))}
        <NavLink to={ROUTES.owner.more} className={cn(row(inMore), 'mt-3 border border-[color-mix(in_srgb,var(--business-fg,var(--foreground))_20%,transparent)]')}>
          <LayoutGrid className="size-5.5 shrink-0" aria-hidden />
          <span className="flex-1">More</span>
        </NavLink>
      </nav>

      <div className="border-t border-[inherit] p-3">
        <p className={cn('truncate px-3 pb-2 text-small', PANEL_MUTED)}>{userName}</p>
        <button
          type="button"
          onClick={onSignOut}
          className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2 text-caption font-medium transition-colors hover:text-danger', PANEL_MUTED, PANEL_HOVER)}
        >
          <LogOut className="size-5" aria-hidden />
          Sign out
        </button>
      </div>
    </div>
  )
}

/**
 * Plan time running out, or already over, said once across the top of every
 * page: the shop stays live either way, but modules lock when it ends.
 */
function PlanEndingBanner() {
  const { access } = usePlanAccess()
  const location = useLocation()
  if (!access || location.pathname === ROUTES.owner.subscription) return null

  const soon = !access.expired && access.daysLeft !== null && access.daysLeft <= 3
  if (!access.expired && !soon) return null

  return (
    <div
      className={cn(
        'border-b px-4 py-2.5 text-caption',
        access.expired ? 'border-danger/30 bg-danger-soft' : 'border-warning/40 bg-warning-soft',
      )}
    >
      <div className="app-container flex max-w-5xl flex-wrap items-center gap-x-3 gap-y-1.5 px-0">
        <Clock className={cn('size-4 shrink-0', access.expired ? 'text-danger' : 'text-warning')} aria-hidden />
        <span className="min-w-0 flex-1 text-foreground">
          {access.expired ? (
            <>
              <b>{access.onFreePlan ? 'Your free days are over.' : 'Your plan has ended.'}</b> Your shop, menu and QR stay
              live, but ordering and other features are paused.
            </>
          ) : (
            <>
              <b>
                {access.daysLeft === 0
                  ? 'Your plan ends today.'
                  : `${access.daysLeft} ${access.daysLeft === 1 ? 'day' : 'days'} left on your ${access.onFreePlan ? 'free time' : 'plan'}.`}
              </b>{' '}
              Choose a plan to keep everything running.
            </>
          )}
        </span>
        <Link
          to={ROUTES.owner.subscription}
          className="rounded-full bg-primary px-3 py-1 text-small font-semibold text-primary-foreground"
        >
          See plans
        </Link>
      </div>
    </div>
  )
}

/** A page the admin hid or locked from the vendor menu (Menu position). */
function PageClosed({ locked, staff }: { locked: boolean; staff: boolean }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <Lock className="size-6" aria-hidden />
      </span>
      <h1 className="text-title font-bold text-foreground">{staff ? 'You can’t open this page' : locked ? 'This page is locked' : 'This page is not available'}</h1>
      <p className="text-caption text-text-secondary">
        {staff
          ? 'If you need it for your work, ask the owner to allow it in Staff.'
          : locked
            ? 'This page is locked for now. It will open here when it is ready.'
            : 'This page is turned off for your shop.'}
      </p>
      <Link to={ROUTES.owner.dashboard} className="font-semibold text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
