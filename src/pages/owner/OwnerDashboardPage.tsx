import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import {
  Users,
  Sparkles,
  Gift,
  BadgeCheck,
  ChevronDown,
  ChevronRight,
  ClipboardList,
  NotebookPen,
  Plus,
  Printer,
  UserCog,
  type LucideIcon,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { MetricCard } from '@/components/data/MetricCard'
import { Reveal } from '@/components/motion/Reveal'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { GameBoxes } from '@/features/games/components/GameBoxes'
import { useDashboard, useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { OnboardingChecklist } from '@/features/owner/components/OnboardingChecklist'
import { PersonalLinkCard } from '@/features/owner/components/PersonalLinkCard'
import { OrderAlertsBanner } from '@/features/owner/components/OrderAlertsBanner'
import { DailyIdeaSection } from '@/features/owner/dashboard/DailyIdeaSection'
import { StaffCodeCard } from '@/features/owner/dashboard/StaffCodeCard'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'
import { useAccess } from '@/features/owner/staffAccess'
import { TodayBoard } from '@/features/owner/dashboard/TodayBoard'
import { TodaySummary } from '@/features/owner/dashboard/TodaySummary'
import { storage } from '@/utils/storage'
import { cn } from '@/utils/cn'
import type { DashboardMetrics } from '@/features/owner/types'

interface MetricDef {
  key: keyof DashboardMetrics
  label: string
  icon: LucideIcon
  /** True for metrics whose data lands in a later milestone. */
  soon?: boolean
}

const METRICS: MetricDef[] = [
  { key: 'todayVisitors', label: "Today's visitors", icon: Users },
  { key: 'todaySpins', label: "Today's spins", icon: Sparkles },
  { key: 'todayRewards', label: 'Rewards won', icon: Gift },
  { key: 'todayRedemptions', label: 'Redemptions', icon: BadgeCheck },
]

const QUICK_ACTIONS = [
  { to: ROUTES.owner.quickOrder, icon: Printer, label: 'New bill' },
  { to: ROUTES.owner.orders, icon: ClipboardList, label: 'Orders' },
  { to: ROUTES.owner.khata, icon: NotebookPen, label: 'Khata (udhaar)' },
  { to: ROUTES.owner.staff, icon: UserCog, label: 'Staff' },
]

/** Remembers on this device whether the owner keeps the full details open. */
const DETAILS_KEY = 'listee.dashboardDetails'

export function OwnerDashboardPage() {
  const reduce = useReducedMotion()
  const [details, setDetails] = useState(() => storage.get(DETAILS_KEY) === '1')
  const { user } = useAuth()
  const { isStaff, can, canOpen } = useAccess()
  const { data, isLoading, isError, refetch } = useDashboard()
  const cakes = useOwnerMenu().daily.find((i) => i.to === ROUTES.owner.cakes)

  if (isLoading) {
    return (
      <div className="flex min-h-[60dvh] items-center justify-center">
        <Spinner size={32} label="Loading dashboard" />
      </div>
    )
  }

  if (isError || !data) {
    return <ErrorState onRetry={() => void refetch()} />
  }

  // First real name word — skip titles/articles ("The Anika Bakery" → "Anika").
  const SKIP = new Set(['the', 'mr', 'mr.', 'mrs', 'mrs.', 'ms', 'dr', 'dr.', 'shri', 'sri', 'smt'])
  const firstName = user?.name?.split(/\s+/).find((w) => w && !SKIP.has(w.toLowerCase())) ?? 'there'

  function toggleDetails() {
    storage.set(DETAILS_KEY, details ? '0' : '1')
    setDetails(!details)
  }

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <p className="text-caption text-text-secondary">Welcome back,</p>
          <h1 className="text-title font-bold text-foreground">{firstName} 👋</h1>
        </div>
        <div className="flex w-full gap-3 sm:w-auto">
          {canOpen(ROUTES.owner.quickOrder) && (
            <Button asChild size="md" className="flex-1">
              <Link to={ROUTES.owner.quickOrder}>
                <Printer aria-hidden className="size-4" /> New bill
              </Link>
            </Button>
          )}
          {canOpen(ROUTES.owner.products) && (
            <Button asChild size="md" variant="gold" className="flex-1">
              <Link to={`${ROUTES.owner.products}?add=1`}>
                <Plus aria-hidden className="size-4" /> Add item
              </Link>
            </Button>
          )}
        </div>
      </div>

      {!isStaff && (
        <>
          <OrderAlertsBanner />
          <MenuOnlyBanner />
        </>
      )}

      {/* A cake order must not be missed; the sidebar has it on a computer. */}
      {cakes && (
        <Link to={cakes.to} className="block rounded-card outline-none focus-visible:ring-2 focus-visible:ring-primary lg:hidden">
          <Card interactive padding="none" className="flex min-h-16 items-center gap-3 px-4">
            <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
              <cakes.icon className="size-5" aria-hidden />
            </span>
            <span className="flex-1 font-bold text-foreground">{cakes.label}</span>
            <ChevronRight className="size-5 text-text-muted" aria-hidden />
          </Card>
        </Link>
      )}

      {data.games && <GameBoxes games={data.games} growLink={canOpen(ROUTES.owner.growSales)} />}

      <TodaySummary />

      {!isStaff && <StaffCodeCard />}

      {data.dailyIdea && can('marketing') && <DailyIdeaSection data={data.dailyIdea} />}

      <Card padding="none">
        <button
          type="button"
          onClick={toggleDetails}
          aria-expanded={details}
          className="flex min-h-15 w-full items-center gap-3 rounded-card px-5 text-left font-bold text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary"
        >
          <span className="flex-1">Full details of today</span>
          <span className="text-caption font-semibold text-text-secondary">
            {details ? 'Hide' : 'Show'}
          </span>
          <ChevronDown
            className={cn('size-5 transition-transform', details && 'rotate-180')}
            aria-hidden
          />
        </button>
      </Card>

      <AnimatePresence initial={false}>
        {details && (
          <motion.div
            key="details"
            initial={reduce ? false : { opacity: 0, y: -8 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-5"
          >
            <TodayBoard />

            <section aria-label="Quick actions" className="space-y-3">
              <h2 className="text-body-lg font-semibold text-foreground">Quick actions</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {QUICK_ACTIONS.filter((a) => canOpen(a.to)).map((a) => (
                  <QuickAction key={a.to} {...a} />
                ))}
              </div>
            </section>

            {!isStaff && (
              <>
            <PersonalLinkCard />

            <section aria-label="Rewards and visits" className="space-y-3">
              <h2 className="text-body-lg font-semibold text-foreground">Rewards & visits today</h2>
              <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                {METRICS.map((m) => (
                  <MetricCard
                    key={m.key}
                    label={m.label}
                    value={data.metrics[m.key]}
                    icon={m.icon}
                    muted={m.soon}
                    hint={m.soon ? 'Available soon' : undefined}
                  />
                ))}
              </div>
            </section>

            <Reveal>
              <Link
                to={ROUTES.owner.subscription}
                className="block rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
              >
                <Card className="flex items-center justify-between" elevation="soft" interactive>
                  <div>
                    <p className="text-caption text-text-secondary">Current plan</p>
                    <p className="text-body-lg font-semibold text-foreground">{data.plan.name}</p>
                  </div>
                  <Badge tone="neutral">
                    {data.plan.maxActiveOffers === null
                      ? 'Unlimited offers'
                      : `Up to ${data.plan.maxActiveOffers} offers`}
                  </Badge>
                </Card>
              </Link>
            </Reveal>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      {!isStaff && <OnboardingChecklist items={data.onboarding} />}
    </div>
  )
}

interface QuickActionProps {
  icon: LucideIcon
  label: string
  to?: string
  soon?: boolean
}

function QuickAction({ icon: Icon, label, to, soon }: QuickActionProps) {
  const content = (
    <Card
      elevation="soft"
      padding="md"
      className="flex h-full flex-col items-start gap-3"
      interactive={!soon}
    >
      <span className="grid size-10 place-items-center rounded-xl bg-primary-soft text-primary">
        <Icon className="size-5" aria-hidden />
      </span>
      <span className="flex items-center gap-2 text-body font-medium text-foreground">
        {label}
        {soon && (
          <Badge tone="neutral" size="sm">
            Soon
          </Badge>
        )}
      </span>
    </Card>
  )

  if (soon || !to) {
    return (
      <div aria-disabled className="cursor-not-allowed opacity-70">
        {content}
      </div>
    )
  }

  return (
    <Link
      to={to}
      className="rounded-[20px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30"
    >
      {content}
    </Link>
  )
}

/** Both kinds of customer order are off: say so, with the way to turn them on. */
function MenuOnlyBanner() {
  const { data: shop } = useOwnerBusiness()
  if (!shop || !shop.ordersPaused || !shop.tableOrdersPaused) return null
  return (
    <Card padding="md" className="flex flex-wrap items-center gap-3 border-sky-200 bg-sky-50">
      <span className="text-2xl" aria-hidden>
        📋
      </span>
      <div className="min-w-0 flex-1 basis-56">
        <p className="font-semibold text-foreground">Customers can only see your menu</p>
        <p className="text-small text-text-secondary">
          To let them order, turn on table QR orders or online orders. It works at once.
        </p>
      </div>
      <Button asChild size="sm">
        <Link to={ROUTES.owner.settingsOrders}>Turn on orders</Link>
      </Button>
    </Card>
  )
}
