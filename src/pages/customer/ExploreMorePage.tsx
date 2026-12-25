import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import type { LucideIcon } from 'lucide-react'
import {
  Armchair,
  Bell,
  CakeSlice,
  CalendarCheck,
  ChevronRight,
  FileText,
  Heart,
  Home,
  LogIn,
  MapPin,
  ReceiptIndianRupee,
  RotateCcw,
  Search,
  Settings,
  ShieldCheck,
  Smartphone,
  Store,
  Tag,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAppConfig } from '@/hooks/useAppConfig'
import { Avatar } from '@/components/ui/avatar'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useStoreScope } from '@/features/store/storeScope'
import { usePublicBusiness } from '@/features/businesses/hooks/usePublicBusiness'
import { useCustomerHomePath } from '@/features/landing/homeEntry'
import { cn } from '@/utils/cn'

const PLAY_FALLBACK = 'https://play.google.com/store/apps/details?id=org.listee.app'

interface Item {
  to: string
  label: string
  hint?: string
  icon: LucideIcon
  tone: string
  /** Full page load (the cake and booking screens sit outside this shell). */
  external?: boolean
}

/**
 * Explore more — the fourth tab, the same for everyone. Inside a shop it starts
 * with that shop (menu, custom cake, book a table), then the rest of Listee:
 * other shops, favourites, deals, your orders, account and settings, help.
 * A customer who came by a shop's own link finds the whole app from here.
 */
export function ExploreMorePage() {
  usePageTitle('Explore more')
  const { user, isAuthenticated } = useAuth()
  const shop = useStoreScope()
  const homePath = useCustomerHomePath()
  const { data: config } = useAppConfig()
  const { data: shopData } = usePublicBusiness(shop?.slug ?? '')
  const biz = shopData?.business

  const shopItems: Item[] = shop
    ? [
        { to: ROUTES.businessProfile(shop.slug), label: 'Menu', hint: 'Order from this shop', icon: UtensilsCrossed, tone: 'bg-primary/10 text-primary' },
        ...(biz?.customCakes
          ? [{ to: ROUTES.cakeBuilder(shop.slug), label: 'Custom cake', hint: 'Design your own cake', icon: CakeSlice, tone: 'bg-pink-100 text-pink-600', external: true }]
          : []),
        ...(biz?.tableBooking
          ? [{ to: ROUTES.bookTable(shop.slug), label: 'Book a table', hint: 'Pick a time and table', icon: Armchair, tone: 'bg-amber-100 text-amber-700', external: true }]
          : []),
      ]
    : []

  const discover: Item[] = [
    { to: homePath, label: 'All shops', hint: 'Home feed', icon: Home, tone: 'bg-sky-100 text-sky-700' },
    { to: ROUTES.nearby, label: 'Shops near me', icon: MapPin, tone: 'bg-emerald-100 text-emerald-700' },
    { to: ROUTES.favorites, label: 'Favourite shops', icon: Heart, tone: 'bg-rose-100 text-rose-600' },
    { to: ROUTES.deals, label: 'Deals & offers', icon: Tag, tone: 'bg-orange-100 text-orange-600' },
    { to: ROUTES.search, label: 'Search', icon: Search, tone: 'bg-violet-100 text-violet-700' },
  ]

  const mine: Item[] = [
    { to: ROUTES.orders, label: 'My orders', icon: ReceiptIndianRupee, tone: 'bg-primary/10 text-primary' },
    { to: ROUTES.cakeOrders, label: 'Cake orders', icon: CakeSlice, tone: 'bg-pink-100 text-pink-600' },
    { to: ROUTES.bookings, label: 'Table bookings', icon: CalendarCheck, tone: 'bg-amber-100 text-amber-700' },
    { to: ROUTES.wallet, label: `${REWARDS_NAME} & coins`, icon: Wallet, tone: 'bg-yellow-100 text-yellow-700' },
    { to: ROUTES.notifications, label: 'Notifications', icon: Bell, tone: 'bg-sky-100 text-sky-700' },
  ]

  const help: Item[] = [
    { to: ROUTES.terms, label: 'Terms', icon: FileText, tone: 'bg-slate-100 text-slate-600' },
    { to: ROUTES.privacy, label: 'Privacy', icon: ShieldCheck, tone: 'bg-slate-100 text-slate-600' },
    { to: ROUTES.refund, label: 'Refunds', icon: RotateCcw, tone: 'bg-slate-100 text-slate-600' },
  ]

  return (
    <div className="mx-auto max-w-2xl space-y-6">
      <h1 className="text-title font-bold text-foreground">Explore more</h1>

      {/* Account + settings first: it is what the old Profile tab was. */}
      <Link
        to={isAuthenticated ? ROUTES.profile : ROUTES.login}
        className="flex items-center gap-3 rounded-card border border-border/60 bg-card p-4 shadow-soft transition hover:shadow-floating"
      >
        {isAuthenticated ? (
          <Avatar name={user?.name ?? ''} src={user?.photoUrl} size="lg" />
        ) : (
          <span className="grid size-12 place-items-center rounded-full bg-primary/10 text-primary">
            <LogIn className="size-6" aria-hidden />
          </span>
        )}
        <span className="min-w-0 flex-1">
          <span className="block truncate text-body-lg font-semibold text-foreground">
            {isAuthenticated ? user?.name : 'Sign in'}
          </span>
          <span className="block truncate text-caption text-text-secondary">
            {isAuthenticated ? 'Profile, PIN, notifications & settings' : 'See your orders, coins and favourites'}
          </span>
        </span>
        <Settings className="size-5 shrink-0 text-text-muted" aria-hidden />
      </Link>

      {shop && (
        <Section title={shop.name} icon={shop.logoUrl ? <img src={shop.logoUrl} alt="" className="size-full object-cover" /> : <Store className="size-4 text-primary" aria-hidden />}>
          <Grid items={shopItems} />
        </Section>
      )}

      <Section title="Discover on Listee">
        <Grid items={discover} />
      </Section>

      <Section title="My stuff">
        <List items={mine} />
      </Section>

      <Section title="Help">
        <List items={help} />
        <a
          href={config?.apps?.customerPlayStore || PLAY_FALLBACK}
          target="_blank"
          rel="noreferrer"
          className="mt-3 flex items-center gap-3 rounded-card bg-gray-900 p-4 text-white"
        >
          <Smartphone className="size-6 shrink-0" aria-hidden />
          <span className="min-w-0 flex-1">
            <span className="block font-semibold">Get the Listee app</span>
            <span className="block text-caption text-white/70">Faster ordering, order alerts and coins</span>
          </span>
          <ChevronRight className="size-5 shrink-0" aria-hidden />
        </a>
      </Section>
    </div>
  )
}

function Section({ title, icon, children }: { title: string; icon?: ReactNode; children: ReactNode }) {
  return (
    <section className="space-y-2.5">
      <h2 className="flex items-center gap-2 text-caption font-bold uppercase tracking-wide text-text-secondary">
        {icon && <span className="grid size-6 place-items-center overflow-hidden rounded-md bg-surface-muted ring-1 ring-border">{icon}</span>}
        <span className="truncate">{title}</span>
      </h2>
      {children}
    </section>
  )
}

function ItemLink({ item, className, children }: { item: Item; className: string; children: ReactNode }) {
  return item.external ? (
    <a href={item.to} className={className}>{children}</a>
  ) : (
    <Link to={item.to} className={className}>{children}</Link>
  )
}

function Grid({ items }: { items: Item[] }) {
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4">
      {items.map((it) => (
        <ItemLink
          key={it.to + it.label}
          item={it}
          className="flex flex-col items-center gap-2 rounded-card border border-border/60 bg-card p-3 text-center shadow-soft transition hover:-translate-y-0.5 hover:shadow-floating"
        >
          <span className={cn('grid size-11 place-items-center rounded-full', it.tone)}>
            <it.icon className="size-5" aria-hidden />
          </span>
          <span className="text-caption font-semibold leading-tight text-foreground">{it.label}</span>
        </ItemLink>
      ))}
    </div>
  )
}

function List({ items }: { items: Item[] }) {
  return (
    <div className="divide-y divide-border/60 overflow-hidden rounded-card border border-border/60 bg-card shadow-soft">
      {items.map((it) => (
        <ItemLink key={it.to} item={it} className="flex items-center gap-3 px-4 py-3 transition hover:bg-surface-muted">
          <span className={cn('grid size-9 shrink-0 place-items-center rounded-full', it.tone)}>
            <it.icon className="size-[18px]" aria-hidden />
          </span>
          <span className="min-w-0 flex-1 truncate font-medium text-foreground">{it.label}</span>
          <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden />
        </ItemLink>
      ))}
    </div>
  )
}
