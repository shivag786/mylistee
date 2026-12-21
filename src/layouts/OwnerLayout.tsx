import { useEffect, useState } from 'react'
import { Link, NavLink, Navigate, Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { ChevronDown, Clock, Lock, LogOut, Menu, PanelLeftClose, PanelLeftOpen, Store } from 'lucide-react'
import {
  applyMenuPreset,
  loadPresetChoice,
  PRESET_LABELS,
  presetForCategory,
  savePresetChoice,
  type MenuPreset,
  type MenuPresetChoice,
} from '@/features/owner/menuPresets'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { Logo } from '@/components/icons/Logo'
import { Avatar } from '@/components/ui/avatar'
import { IconButton } from '@/components/ui/icon-button'
import { Spinner } from '@/components/feedback/Spinner'
import { PageTransition } from '@/components/motion/PageTransition'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { OwnerNav } from '@/features/owner/components/OwnerNav'
import { OrderAlertsWatcher, OrdersPill } from '@/features/owner/components/OrdersPill'
import { OWNER_NAV, visibleOwnerNav } from '@/features/owner/ownerNav'
import { arrangeOwnerNav, ownerMenuStateFor, type ArrangedNavGroup } from '@/features/owner/ownerMenuLayout'
import { toast } from '@/utils/toast'
import { useAppConfig } from '@/hooks/useAppConfig'
import { usePlanAccess } from '@/features/owner/hooks/usePlanAccess'
import { SuspenseOutlet } from '@/app/PageLoader'
import { LegalFooter } from '@/components/navigation/LegalFooter'
import { cn } from '@/utils/cn'

/**
 * App shell for the business owner (document/phase/07). A proper responsive
 * panel: a fixed sidebar with every feature on desktop, and a top bar + bottom
 * nav on mobile. Owners without a business are sent to registration first.
 */
const POS_MENU_KEY = 'listee.posMenu'

export function OwnerLayout() {
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  // Billing screens (Quick order, POS): the sidebar can be hidden for room; remembered.
  const isPos = [ROUTES.owner.quickOrder, ROUTES.owner.pos].some((p) => location.pathname.startsWith(p))
  const [posMenuHidden, setPosMenuHidden] = useState(() => localStorage.getItem(POS_MENU_KEY) === 'hidden')
  const hideMenu = isPos && posMenuHidden
  function toggleMenu() {
    const next = !posMenuHidden
    setPosMenuHidden(next)
    localStorage.setItem(POS_MENU_KEY, next ? 'hidden' : 'shown')
  }
  const { user, signOut } = useAuth()
  const { data: business, isLoading, isError } = useOwnerBusiness()
  const { data: config } = useAppConfig()
  // Custom cakes show only where the admin allows it for the shop's category.
  const nav = visibleOwnerNav(OWNER_NAV, config?.ownerModules).filter(
    (item) => item.to !== ROUTES.owner.cakes || business?.customCakes?.available !== false,
  )
  // Menu position (admin): order, headings, hidden and locked pages.
  // Menu preset: what a restaurant / cafe / bakery uses daily first, the rest under "More tools".
  const [presetChoice, setPresetChoice] = useState<MenuPresetChoice>(loadPresetChoice)
  const autoPreset = presetForCategory(business?.category?.slug)
  const preset: MenuPreset = presetChoice === 'auto' ? autoPreset : presetChoice
  const groups = applyMenuPreset(arrangeOwnerNav(nav, config?.ownerMenu), preset)
  function choosePreset(c: MenuPresetChoice) {
    setPresetChoice(c)
    savePresetChoice(c)
  }
  const presetProps = { presetChoice, autoPreset, onPreset: choosePreset }
  const pageState = ownerMenuStateFor(location.pathname, config?.ownerMenu)
  // "Listee for Business": a dark sidebar/top bar when the admin set a panel colour.
  const darkPanel = Boolean(config?.theme?.business)

  // Tapping a drawer link navigates but leaves the drawer mounted, so close it
  // whenever the route changes.
  useEffect(() => {
    setMenuOpen(false)
  }, [location.pathname])

  async function handleSignOut() {
    await signOut().catch(() => undefined)
    // Back to the main website (listee.org), not the login page: a full load,
    // so the sign-in guard cannot catch the empty session first.
    window.location.replace(ROUTES.home)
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
    <div className={cn('flex min-h-dvh flex-col bg-background', !hideMenu && 'lg:pl-64')}>
      {/* Desktop sidebar */}
      <aside className={cn('fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r', !hideMenu && 'lg:flex', PANEL)}>
        <OwnerSidebar
          darkPanel={darkPanel}
          groups={groups}
          businessName={businessName}
          businessLogo={business?.logoUrl}
          userName={user?.name}
          onSignOut={() => void handleSignOut()}
          {...presetProps}
        />
      </aside>

      {/* Mobile top bar */}
      <header className={cn('sticky top-0 z-30 border-b shadow-soft lg:hidden', PANEL)}>
        <div className="app-container flex h-16 items-center justify-between">
          <div className="flex items-center gap-1">
            <IconButton aria-label="Open menu" className={PANEL_BUTTON} onClick={() => setMenuOpen(true)}>
              <Menu aria-hidden />
            </IconButton>
            <Link to={ROUTES.owner.dashboard} aria-label="Business dashboard" className="flex items-center gap-2">
              <Logo size={30} />
              <span className="grid min-w-0 leading-tight">
                <span className="max-w-32 truncate text-body font-semibold">{businessName}</span>
                {darkPanel && <span className={cn('text-[10px] font-semibold uppercase tracking-wider', PANEL_MUTED)}>Listee for Business</span>}
              </span>
            </Link>
          </div>
          <div className="flex items-center gap-2">
            <OrdersPill />
            <IconButton aria-label="Sign out" className={PANEL_BUTTON} onClick={() => void handleSignOut()}>
              <LogOut aria-hidden />
            </IconButton>
            <Avatar name={user?.name ?? 'Owner'} src={user?.photoUrl} size="md" />
          </div>
        </div>
      </header>

      {/* Mobile side menu — the bottom bar only holds five tabs, so everything
          else (Tables & service, Redeem, Reviews, Analytics, Plan & billing, …)
          lives here rather than being unreachable on a phone. */}
      <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
        <SheetContent
          side="left"
          className={cn('w-[82%] max-w-xs gap-0 overflow-hidden rounded-r-3xl p-0 shadow-2xl lg:hidden', PANEL)}
        >
          <SheetTitle className="sr-only">Business menu</SheetTitle>
          <OwnerSidebar
            darkPanel={darkPanel}
            groups={groups}
            businessName={businessName}
            businessLogo={business?.logoUrl}
            userName={user?.name}
            onSignOut={() => void handleSignOut()}
            {...presetProps}
          />
        </SheetContent>
      </Sheet>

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
        <OrdersPill />
      </div>

      <PlanEndingBanner />

      <main id="main-content" className={cn('app-container flex-1 py-5 pb-24 lg:pb-8', isPos ? 'max-w-none' : 'max-w-5xl')}>
        <AnimatePresence mode="wait">
          <PageTransition key={location.pathname}>
            {pageState === 'show' ? (
              <SuspenseOutlet>
                <Outlet />
              </SuspenseOutlet>
            ) : (
              <PageClosed locked={pageState === 'lock'} />
            )}
          </PageTransition>
        </AnimatePresence>
      </main>

      <LegalFooter />

      <OrderAlertsWatcher />

      <OwnerNav />
    </div>
  )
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
  groups,
  businessName,
  businessLogo,
  userName,
  onSignOut,
  presetChoice,
  autoPreset,
  onPreset,
}: {
  darkPanel: boolean
  groups: ArrangedNavGroup[]
  businessName: string
  businessLogo?: string | null
  userName?: string
  onSignOut: () => void
  presetChoice: MenuPresetChoice
  autoPreset: MenuPreset
  onPreset: (c: MenuPresetChoice) => void
}) {
  const location = useLocation()
  const { isLocked } = usePlanAccess()
  const [moreOpen, setMoreOpen] = useState(false)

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

      <nav className="flex-1 overflow-y-auto p-3" aria-label="Business">
        {groups.map(({ id, title, items, folded }) => {
          // "More tools" opens on tap, or by itself when the page you are on is inside it.
          const inside = items.some(({ to }) => location.pathname === to || location.pathname.startsWith(`${to}/`))
          const open = !folded || moreOpen || inside
          return (
          <div key={id} className="mb-2">
            {folded ? (
              <button
                type="button"
                onClick={() => setMoreOpen((o) => !o)}
                aria-expanded={open}
                className={cn('mt-2 flex w-full items-center gap-2 rounded-lg px-3 py-2 text-[11px] font-bold uppercase tracking-wider', PANEL_MUTED, PANEL_HOVER)}
              >
                <span className="flex-1 text-left">
                  {title} ({items.length})
                </span>
                <ChevronDown className={cn('size-4 transition', open && 'rotate-180')} aria-hidden />
              </button>
            ) : title ? (
              <p className={cn('px-3 pb-1 pt-3 text-[10px] font-bold uppercase tracking-wider', PANEL_MUTED)}>{title}</p>
            ) : null}
            {open && (
            <div className="space-y-0.5">
        {items.map(({ to, label, icon: Icon, module, locked }) => {
          const active = location.pathname === to || location.pathname.startsWith(`${to}/`)
          if (locked) {
            return (
              <button
                key={to}
                type="button"
                onClick={() => toast.info(`${label} is locked by Listee for now.`)}
                className={cn('flex w-full items-center gap-3 rounded-lg px-3 py-2.5 text-left text-caption font-medium opacity-60 transition-colors', PANEL_MUTED, PANEL_HOVER)}
              >
                <Icon className="size-5 shrink-0" aria-hidden />
                <span className="flex-1">{label}</span>
                <Lock className="size-3.5 shrink-0" aria-label="Locked" />
              </button>
            )
          }
          return (
            <NavLink
              key={to}
              to={to}
              className={cn(
                'flex items-center gap-3 rounded-lg px-3 py-2.5 text-caption font-medium transition-colors',
                active
                  ? darkPanel
                    ? 'bg-gold font-semibold text-gold-foreground'
                    : 'bg-primary-soft text-primary'
                  : cn(PANEL_MUTED, PANEL_HOVER, 'hover:text-[var(--business-fg,var(--foreground))]'),
              )}
            >
              <Icon className="size-5 shrink-0" aria-hidden />
              <span className="flex-1">{label}</span>
              {isLocked(module) && module !== 'whatsapp' && <Lock className="size-3.5 shrink-0 opacity-70" aria-label="Not in your plan" />}
            </NavLink>
          )
        })}
            </div>
            )}
          </div>
          )
        })}
      </nav>

      <div className="border-t border-[inherit] p-3">
        <label className={cn('flex items-center gap-2 px-3 pb-2 text-small', PANEL_MUTED)}>
          <span className="shrink-0">Menu for</span>
          <select
            value={presetChoice}
            onChange={(e) => onPreset(e.target.value as MenuPresetChoice)}
            className="min-w-0 flex-1 rounded-md border border-[inherit] bg-transparent px-1.5 py-1 text-small font-semibold text-[var(--business-fg,var(--foreground))]"
            aria-label="Which menu to show"
          >
            <option value="auto">Auto · {PRESET_LABELS[autoPreset]}</option>
            {(['restaurant', 'cafe', 'bakery', 'all'] as const).map((p) => (
              <option key={p} value={p}>
                {PRESET_LABELS[p]}
              </option>
            ))}
          </select>
        </label>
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
function PageClosed({ locked }: { locked: boolean }) {
  return (
    <div className="mx-auto flex max-w-sm flex-col items-center gap-3 py-16 text-center">
      <span className="grid size-14 place-items-center rounded-full bg-primary-soft text-primary">
        <Lock className="size-6" aria-hidden />
      </span>
      <h1 className="text-title font-bold text-foreground">{locked ? 'This page is locked' : 'This page is not available'}</h1>
      <p className="text-caption text-text-secondary">
        {locked ? 'Listee has locked this page for now. It will open here when it is ready.' : 'This page is turned off for your shop.'}
      </p>
      <Link to={ROUTES.owner.dashboard} className="font-semibold text-primary hover:underline">
        Back to dashboard
      </Link>
    </div>
  )
}
