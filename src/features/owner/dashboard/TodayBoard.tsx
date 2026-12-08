import { useMemo, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import {
  AlertTriangle,
  Armchair,
  ArrowDownRight,
  ArrowUpRight,
  Banknote,
  BellRing,
  Boxes,
  CalendarCheck,
  ChefHat,
  ChevronRight,
  ClipboardList,
  CreditCard,
  Globe,
  NotebookPen,
  PackageX,
  ReceiptText,
  RefreshCw,
  Smartphone,
  Star,
  UserCheck,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { SERVICE_META, SERVICE_TYPES } from '@/features/orders/serviceTypes'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ROUTES } from '@/constants/routes'
import { apiClient } from '@/services/apiClient'
import { useCountUp } from '@/hooks/useCountUp'
import { cn } from '@/utils/cn'
import type { PaymentRow, StaffToday, TodayBill, TodayData } from './todayTypes'

const money = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
const time = (iso: string | null) =>
  iso ? new Date(iso).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit', hour12: true }) : ''
const weekday = (date: string) => new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short' })

const ORDERS = ROUTES.owner.orders
/** The Orders page, already filtered: `ordersTab('completed', { payment: 'cash' })` is "cash today". */
const ordersTab = (tab: 'active' | 'completed' | 'cancelled' | 'all', filters: Record<string, string> = {}) => {
  const q = new URLSearchParams(tab === 'active' ? filters : { tab, ...filters }).toString()
  return q ? `${ORDERS}?${q}` : ORDERS
}

/** One colour per way of paying, used on tiles and on each bill. */
const PAY: Record<string, { label: string; icon: LucideIcon; tile: string; chip: string; bar: string }> = {
  cash: { label: 'Cash', icon: Banknote, tile: 'from-emerald-50 to-emerald-100/60 border-emerald-200 text-emerald-800', chip: 'bg-emerald-100 text-emerald-800', bar: 'bg-emerald-500' },
  upi: { label: 'UPI', icon: Smartphone, tile: 'from-indigo-50 to-indigo-100/60 border-indigo-200 text-indigo-800', chip: 'bg-indigo-100 text-indigo-800', bar: 'bg-indigo-500' },
  card: { label: 'Card', icon: CreditCard, tile: 'from-sky-50 to-sky-100/60 border-sky-200 text-sky-800', chip: 'bg-sky-100 text-sky-800', bar: 'bg-sky-500' },
  online: { label: 'Online / app', icon: Globe, tile: 'from-violet-50 to-violet-100/60 border-violet-200 text-violet-800', chip: 'bg-violet-100 text-violet-800', bar: 'bg-violet-500' },
  credit: { label: 'Khata', icon: NotebookPen, tile: 'from-amber-50 to-amber-100/60 border-amber-200 text-amber-800', chip: 'bg-amber-100 text-amber-800', bar: 'bg-amber-500' },
}

/** "UPI ₹150 + Cash ₹50" → colour of its first way. */
function payKey(label: string | null): string | null {
  if (!label) return null
  const first = label.split('+')[0].toLowerCase()
  if (first.includes('cash')) return 'cash'
  if (first.includes('upi')) return 'upi'
  if (first.includes('card')) return 'card'
  if (first.includes('khata')) return 'credit'
  return 'online'
}

export function TodayBoard() {
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: ['owner', 'today'],
    queryFn: () => apiClient.get<TodayData>('business/dashboard/today'),
    refetchInterval: 60_000,
  })

  if (isLoading) {
    return (
      <div className="flex min-h-[30dvh] items-center justify-center">
        <Spinner size={28} label="Loading today" />
      </div>
    )
  }
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between gap-2">
        <h2 className="text-body-lg font-bold text-foreground">
          Today ·{' '}
          <span className="font-semibold text-text-secondary">
            {new Date(`${data.date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'long', day: 'numeric', month: 'short' })}
          </span>
        </h2>
        <button
          type="button"
          onClick={() => void refetch()}
          className="inline-flex items-center gap-1.5 rounded-full px-3 py-1.5 text-small font-semibold text-text-secondary hover:bg-surface-muted"
        >
          <RefreshCw className={cn('size-3.5', isFetching && 'animate-spin')} aria-hidden />
          Updated {time(data.at)}
        </button>
      </div>

      <SalesHero data={data} />
      {data.money && <PaymentTiles money={data.money} />}
      <LiveRow data={data} />

      <div className="grid gap-4 lg:grid-cols-5">
        <div className="lg:col-span-3">
          <BillsCard bills={data.bills} />
        </div>
        <div className="space-y-4 lg:col-span-2">
          {data.money?.sources && <WhereFrom money={data.money} bills={data.bills.list} />}
          {data.money?.hourly && data.money.hourly.length > 0 && <HourlyCard hourly={data.money.hourly} />}
          {data.money?.topItems && data.money.topItems.length > 0 && <TopItems items={data.money.topItems} />}
        </div>
      </div>

      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {data.staff && data.staff.total > 0 && <StaffCard staff={data.staff} byStaff={data.money?.byStaff} />}
        {(data.stock || data.menu.soldOut > 0) && <StockCard stock={data.stock ?? null} menu={data.menu} />}
        {data.khata && <KhataCard khata={data.khata} />}
        {data.money?.cancelled && <WatchCard money={data.money} />}
        {data.customers && <CustomersCard customers={data.customers} />}
        {data.alerts && data.alerts.unread > 0 && <AlertsCard alerts={data.alerts} />}
      </div>
    </div>
  )
}

// ---- Hero ---------------------------------------------------------------

function SalesHero({ data }: { data: TodayData }) {
  const sales = data.money?.sales
  const shown = useCountUp(Math.round(sales ?? data.bills.total))
  const week = data.week ?? []
  const max = Math.max(1, ...week.map((d) => d.amount))
  const last = data.money?.lastWeek?.total ?? 0
  const change = sales !== undefined && last > 0 ? Math.round(((sales - last) / last) * 100) : null

  return (
    <Link
      to={sales !== undefined ? ROUTES.owner.analytics : ORDERS}
      className="group block overflow-hidden rounded-[24px] bg-gradient-to-br from-indigo-600 via-violet-600 to-fuchsia-500 p-5 text-white shadow-floating focus-visible:outline-none focus-visible:ring-4 focus-visible:ring-violet-300 sm:p-6"
    >
      <div className="flex flex-wrap items-end justify-between gap-5">
        <div className="min-w-0">
          <p className="text-caption font-semibold uppercase tracking-wider text-white/75">
            {sales !== undefined ? "Today's sales" : "Today's bills"}
          </p>
          <p className="mt-1 text-[2.6rem] font-extrabold leading-none tracking-tight sm:text-5xl">
            {sales !== undefined ? `₹${shown.toLocaleString('en-IN')}` : shown}
          </p>
          <div className="mt-3 flex flex-wrap gap-2 text-small font-semibold">
            <span className="rounded-full bg-white/15 px-2.5 py-1">{data.bills.paid} paid</span>
            {data.bills.open > 0 && <span className="rounded-full bg-white/15 px-2.5 py-1">{data.bills.open} open</span>}
            {data.money?.averageBill !== undefined && data.money.averageBill > 0 && (
              <span className="rounded-full bg-white/15 px-2.5 py-1">Avg bill {money(data.money.averageBill)}</span>
            )}
            {change !== null && (
              <span className={cn('inline-flex items-center gap-1 rounded-full px-2.5 py-1', change >= 0 ? 'bg-emerald-400/30' : 'bg-rose-400/35')}>
                {change >= 0 ? <ArrowUpRight className="size-3.5" aria-hidden /> : <ArrowDownRight className="size-3.5" aria-hidden />}
                {Math.abs(change)}% vs last {weekday(data.date)}
              </span>
            )}
          </div>
        </div>
        {week.length > 0 && (
          <div className="flex h-24 items-end gap-1.5" aria-label="Sales, last 7 days">
            {week.map((d, i) => (
              <div key={d.date} className="flex flex-col items-center gap-1">
                <div
                  title={`${weekday(d.date)}: ${money(d.amount)}`}
                  className={cn('w-6 rounded-md sm:w-7', i === week.length - 1 ? 'bg-white' : 'bg-white/35')}
                  style={{ height: `${Math.max(6, (d.amount / max) * 72)}px` }}
                />
                <span className="text-[10px] font-semibold text-white/75">{weekday(d.date).slice(0, 2)}</span>
              </div>
            ))}
          </div>
        )}
      </div>
    </Link>
  )
}

// ---- Money by way of payment --------------------------------------------

function PaymentTiles({ money: m }: { money: NonNullable<TodayData['money']> }) {
  const by = (method: string) => m.payments.filter((p: PaymentRow) => p.method === method)
  const sum = (rows: PaymentRow[]) => ({ amount: rows.reduce((s, r) => s + r.amount, 0), orders: rows.reduce((s, r) => s + r.orders, 0) })
  const tiles = [
    { key: 'cash', ...sum(by('cash')) },
    { key: 'upi', ...sum(by('upi')) },
    { key: 'card', ...sum(by('card')) },
    { key: 'online', ...sum([...by('online'), ...by('app')]) },
    { key: 'credit', ...sum(by('credit')) },
  ]

  return (
    <section aria-label="Money by way of payment" className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
      {tiles.map((t) => {
        const s = PAY[t.key]
        return (
          <Link
            key={t.key}
            to={t.key === 'credit' ? ROUTES.owner.khata : ordersTab('completed', { payment: t.key })}
            className={cn('rounded-2xl border bg-gradient-to-br p-3.5 transition-transform hover:-translate-y-0.5 hover:shadow-soft', s.tile)}
          >
            <span className="flex items-center gap-1.5 text-small font-bold">
              <s.icon className="size-4" aria-hidden /> {s.label}
            </span>
            <span className="mt-1 block text-title font-extrabold">{money(t.amount)}</span>
            <span className="text-small opacity-80">{t.orders === 1 ? '1 bill' : `${t.orders} bills`}</span>
          </Link>
        )
      })}
      <Link to={ROUTES.owner.cash} className="rounded-2xl border border-slate-700 bg-slate-800 p-3.5 text-white transition-transform hover:-translate-y-0.5 hover:shadow-soft">
        <span className="flex items-center gap-1.5 text-small font-bold text-slate-300">
          <Wallet className="size-4" aria-hidden /> Cash in drawer
        </span>
        <span className="mt-1 block text-title font-extrabold">{money(m.cash.expected)}</span>
        <span className="text-small text-slate-300" title="Opening + cash sales + cash in − cash out">
          {m.closed ? 'Day closed' : `Opening ${money(m.cash.opening)}${m.cash.out > 0 ? ` · out ${money(m.cash.out)}` : ''}`}
        </span>
      </Link>
    </section>
  )
}

// ---- Live right now -----------------------------------------------------

function LiveRow({ data }: { data: TodayData }) {
  const { live, tables } = data
  const k = live.kitchen
  return (
    <section aria-label="Right now" className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-5">
      <LiveTile
        to={ordersTab('active', { source: 'customer' })}
        icon={BellRing}
        tone="rose"
        label="Waiting to accept"
        value={String(live.waiting)}
        note={live.waiting > 0 ? 'Accept now' : 'All caught up'}
        pulse={live.waiting > 0}
      />
      <LiveTile to={ordersTab('active', { payment: 'unpaid' })} icon={ReceiptText} tone="orange" label="Open bills" value={String(live.openBills)} note={`${money(live.openAmount)} to collect`} />
      {k && (
        <LiveTile
          to={ORDERS}
          icon={ChefHat}
          tone="teal"
          label="Kitchen"
          value={`${k.queued + k.preparing}`}
          note={`${k.preparing} cooking · ${k.ready} ready`}
        />
      )}
      {tables && tables.total > 0 && (
        <LiveTile to={ROUTES.owner.tables} icon={Armchair} tone="blue" label="Tables in use" value={`${tables.busy}/${tables.total}`} note={`${tables.free} free`}>
          <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-blue-100">
            <div className="h-full rounded-full bg-blue-500" style={{ width: `${(tables.busy / Math.max(1, tables.total)) * 100}%` }} />
          </div>
        </LiveTile>
      )}
      {tables && (
        <LiveTile
          to={ROUTES.owner.bookings}
          icon={CalendarCheck}
          tone="fuchsia"
          label="Bookings today"
          value={String(tables.bookings)}
          note={tables.next ? `Next ${time(tables.next.at)} · ${tables.next.name} (${tables.next.guests})` : `${tables.guests} guests`}
        />
      )}
    </section>
  )
}

const TONES = {
  rose: 'bg-rose-100 text-rose-600',
  orange: 'bg-orange-100 text-orange-600',
  teal: 'bg-teal-100 text-teal-700',
  blue: 'bg-blue-100 text-blue-600',
  fuchsia: 'bg-fuchsia-100 text-fuchsia-600',
  emerald: 'bg-emerald-100 text-emerald-700',
  amber: 'bg-amber-100 text-amber-700',
  violet: 'bg-violet-100 text-violet-700',
  slate: 'bg-slate-100 text-slate-700',
} as const

function LiveTile({
  to,
  icon: Icon,
  tone,
  label,
  value,
  note,
  pulse,
  children,
}: {
  to: string
  icon: LucideIcon
  tone: keyof typeof TONES
  label: string
  value: string
  note?: string
  pulse?: boolean
  children?: ReactNode
}) {
  return (
    <Link to={to} className="block rounded-2xl focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary/30">
      <Card padding="sm" interactive className="h-full">
        <div className="flex items-center gap-2">
          <span className={cn('relative grid size-9 place-items-center rounded-xl', TONES[tone])}>
            <Icon className="size-[18px]" aria-hidden />
            {pulse && <span className="absolute -right-0.5 -top-0.5 size-2.5 animate-ping rounded-full bg-rose-500" aria-hidden />}
          </span>
          <span className="text-small font-semibold text-text-secondary">{label}</span>
        </div>
        <p className="mt-2 text-title font-extrabold text-foreground">{value}</p>
        {note && <p className="line-clamp-2 text-small text-text-secondary">{note}</p>}
        {children}
      </Card>
    </Link>
  )
}

// ---- Every bill of the day ----------------------------------------------

type BillFilter = 'all' | 'paid' | 'open' | 'cancelled'

function BillsCard({ bills }: { bills: TodayData['bills'] }) {
  const [filter, setFilter] = useState<BillFilter>('all')
  const isPaid = (b: TodayBill) => b.status === 'paid' || b.status === 'completed'
  const isOpen = (b: TodayBill) => b.status === 'placed' || b.status === 'confirmed'
  const list = useMemo(
    () =>
      bills.list.filter((b) =>
        filter === 'all' ? true : filter === 'paid' ? isPaid(b) : filter === 'open' ? isOpen(b) : b.status === 'cancelled',
      ),
    [bills.list, filter],
  )
  const chips: { key: BillFilter; label: string; n: number }[] = [
    { key: 'all', label: 'All', n: bills.total + bills.cancelled },
    { key: 'paid', label: 'Paid', n: bills.paid },
    { key: 'open', label: 'Open', n: bills.open },
    { key: 'cancelled', label: 'Cancelled', n: bills.cancelled },
  ]

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 px-4 py-3">
        <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
          <ClipboardList className="size-5 text-primary" aria-hidden /> Today's bills
        </h3>
        <div className="flex flex-wrap gap-1" role="group" aria-label="Show bills">
          {chips.map((c) => (
            <button
              key={c.key}
              type="button"
              aria-pressed={filter === c.key}
              onClick={() => setFilter(c.key)}
              className={cn(
                'rounded-full px-2.5 py-1 text-small font-semibold transition-colors',
                filter === c.key ? 'bg-foreground text-background' : 'bg-surface-muted text-text-secondary hover:text-foreground',
              )}
            >
              {c.label} {c.n}
            </button>
          ))}
        </div>
      </div>
      {list.length === 0 ? (
        <p className="px-4 py-10 text-center text-caption text-text-secondary">No bills here yet today.</p>
      ) : (
        <ul className="max-h-[30rem] divide-y divide-border/60 overflow-y-auto">
          {list.map((b) => (
            <li key={b.id}>
              <Link
                to={ordersTab(isOpen(b) ? 'active' : b.status === 'cancelled' ? 'cancelled' : 'completed', { q: b.token })}
                className="flex items-center gap-3 px-4 py-2.5 hover:bg-surface-muted/70"
              >
                <span className="w-14 shrink-0 text-small font-semibold text-text-secondary">{time(b.at)}</span>
                <span className="min-w-0 flex-1">
                  <span className={cn('block truncate text-caption font-bold text-foreground', b.status === 'cancelled' && 'line-through opacity-60')}>
                    #{b.token} · {b.table ? `Table ${b.table}` : b.service}
                    {b.customer ? ` · ${b.customer}` : ''}
                  </span>
                  <span className="block truncate text-small text-text-secondary">
                    {b.merged ? 'Moved into another bill' : `${b.items} ${b.items === 1 ? 'item' : 'items'}`} · {SOURCE[b.source]}
                    {b.by ? ` · by ${b.by}` : ''}
                  </span>
                </span>
                <span className="flex shrink-0 flex-col items-end gap-1">
                  <span className={cn('text-caption font-extrabold text-foreground', b.status === 'cancelled' && 'line-through opacity-60')}>{money(b.total)}</span>
                  <BillTag bill={b} />
                </span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      <Link to={ORDERS} className="flex items-center justify-center gap-1 border-t border-border/60 py-2.5 text-caption font-semibold text-primary hover:bg-primary-soft/40">
        Open orders <ChevronRight className="size-4" aria-hidden />
      </Link>
    </Card>
  )
}

const SOURCE: Record<TodayBill['source'], string> = { counter: 'Counter', table_qr: 'Table QR', link: 'Shop link', app: 'Listee app' }

function BillTag({ bill }: { bill: TodayBill }) {
  if (bill.status === 'cancelled') {
    return <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-600">{bill.merged ? 'Merged' : 'Cancelled'}</span>
  }
  if (bill.status === 'placed') return <span className="rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700">New</span>
  if (bill.status === 'confirmed') return <span className="rounded-full bg-orange-100 px-2 py-0.5 text-[11px] font-bold text-orange-700">Open</span>
  const key = payKey(bill.payment)
  return (
    <span className={cn('max-w-40 truncate rounded-full px-2 py-0.5 text-[11px] font-bold', key ? PAY[key].chip : 'bg-surface-muted text-text-secondary')} title={bill.payment ?? ''}>
      {bill.payment ?? 'Paid'}
    </span>
  )
}

// ---- Where it came from -------------------------------------------------

const squash = (v: string) => v.toLowerCase().replace(/[^a-z]/g, '')
/** "Dine-in" from the day report back to dine_in, for the Orders filter. */
const serviceKey = (label: string) => SERVICE_TYPES.find((t) => squash(SERVICE_META[t].label) === squash(label) || squash(t) === squash(label))

function WhereFrom({ money: m, bills }: { money: NonNullable<TodayData['money']>; bills: TodayBill[] }) {
  const s = m.sources!
  const paid = bills.filter((b) => b.status === 'paid' || b.status === 'completed')
  const qr = paid.filter((b) => b.source === 'table_qr').reduce((sum, b) => sum + b.total, 0)
  const rows = [
    { label: 'Counter / POS', to: ordersTab('completed', { source: 'counter' }), amount: s.counter.amount, orders: s.counter.orders, bar: 'bg-orange-500' },
    { label: 'Table QR', to: ordersTab('completed', { source: 'customer', service: 'dine_in' }), amount: qr, orders: paid.filter((b) => b.source === 'table_qr').length, bar: 'bg-teal-500' },
    { label: 'App & shop link', to: ordersTab('completed', { source: 'customer' }), amount: Math.max(0, s.app.amount - qr), orders: Math.max(0, s.app.orders - paid.filter((b) => b.source === 'table_qr').length), bar: 'bg-violet-500' },
  ].filter((r) => r.orders > 0 || r.amount > 0)
  const services = m.services ?? []
  const total = Math.max(1, rows.reduce((t, r) => t + r.amount, 0))
  const sTotal = Math.max(1, services.reduce((t, r) => t + r.amount, 0))
  const sColors = ['bg-blue-500', 'bg-pink-500', 'bg-lime-500', 'bg-cyan-500', 'bg-yellow-500']

  return (
    <Card padding="md">
      <h3 className="mb-3 text-body font-bold text-foreground">Where the money came from</h3>
      {rows.length === 0 ? (
        <p className="text-caption text-text-secondary">No paid bills yet.</p>
      ) : (
        <>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-muted">
            {rows.map((r) => (
              <div key={r.label} className={r.bar} style={{ width: `${(r.amount / total) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-3 space-y-1.5">
            {rows.map((r) => (
              <li key={r.label}>
                <Link to={r.to} className="-mx-1.5 flex items-center gap-2 rounded-lg px-1.5 py-0.5 text-caption hover:bg-surface-muted">
                  <span className={cn('size-2.5 rounded-full', r.bar)} aria-hidden />
                  <span className="flex-1 text-text-secondary">{r.label} · {r.orders}</span>
                  <span className="font-bold text-foreground">{money(r.amount)}</span>
                  <ChevronRight className="size-3.5 text-text-muted" aria-hidden />
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
      {services.length > 0 && (
        <>
          <p className="mb-2 mt-4 text-small font-bold uppercase tracking-wide text-text-muted">By service</p>
          <div className="flex h-3 overflow-hidden rounded-full bg-surface-muted">
            {services.map((r, i) => (
              <div key={r.label} className={sColors[i % sColors.length]} style={{ width: `${(r.amount / sTotal) * 100}%` }} />
            ))}
          </div>
          <ul className="mt-3 grid grid-cols-2 gap-1.5">
            {services.map((r, i) => (
              <li key={r.label}>
                <Link
                  to={ordersTab('completed', serviceKey(r.label) ? { service: serviceKey(r.label)! } : {})}
                  className="-mx-1 flex items-center gap-1.5 rounded-lg px-1 py-0.5 text-small hover:bg-surface-muted"
                >
                  <span className={cn('size-2.5 rounded-full', sColors[i % sColors.length])} aria-hidden />
                  <span className="truncate text-text-secondary">{r.label}</span>
                  <span className="ml-auto font-bold text-foreground">{money(r.amount)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </Card>
  )
}

function HourlyCard({ hourly }: { hourly: NonNullable<NonNullable<TodayData['money']>['hourly']> }) {
  const hours = [...hourly].sort((a, b) => a.hour - b.hour)
  const from = hours[0].hour
  const to = hours[hours.length - 1].hour
  const span = Array.from({ length: to - from + 1 }, (_, i) => from + i)
  const byHour = new Map(hours.map((h) => [h.hour, h]))
  const max = Math.max(1, ...hours.map((h) => h.amount))
  const peak = hours.reduce((a, b) => (b.amount > a.amount ? b : a))
  const label = (h: number) => `${h % 12 || 12}${h < 12 ? 'a' : 'p'}`

  return (
    <Link to={ROUTES.owner.analytics} className="block rounded-[20px]">
    <Card padding="md" interactive>
      <div className="mb-3 flex items-baseline justify-between">
        <h3 className="text-body font-bold text-foreground">Sales by hour</h3>
        <span className="text-small font-semibold text-text-secondary">Busiest {label(peak.hour)}m · {money(peak.amount)}</span>
      </div>
      <div className="flex h-28 items-end gap-1">
        {span.map((h) => {
          const v = byHour.get(h)?.amount ?? 0
          return (
            <div key={h} className="flex flex-1 flex-col items-center gap-1">
              <div
                title={`${label(h)}m: ${money(v)}`}
                className={cn('w-full rounded-t-md', h === peak.hour ? 'bg-gradient-to-t from-orange-500 to-amber-400' : 'bg-gradient-to-t from-indigo-400 to-violet-300')}
                style={{ height: `${Math.max(v > 0 ? 6 : 2, (v / max) * 96)}px` }}
              />
              <span className="text-[10px] text-text-muted">{label(h)}</span>
            </div>
          )
        })}
      </div>
    </Card>
    </Link>
  )
}

function TopItems({ items }: { items: NonNullable<NonNullable<TodayData['money']>['topItems']> }) {
  const max = Math.max(1, ...items.map((i) => i.quantity))
  const medal = ['bg-amber-400', 'bg-slate-300', 'bg-orange-300']
  return (
    <Link to={ROUTES.owner.products} className="block rounded-[20px]">
      <Card padding="md" interactive>
        <h3 className="mb-3 text-body font-bold text-foreground">Selling most today</h3>
        <ul className="space-y-2.5">
          {items.map((it, i) => (
            <li key={it.name}>
              <div className="flex items-center gap-2 text-caption">
                <span className={cn('grid size-5 place-items-center rounded-full text-[10px] font-extrabold text-white', medal[i] ?? 'bg-slate-400')}>{i + 1}</span>
                <span className="min-w-0 flex-1 truncate font-semibold text-foreground">{it.name}</span>
                <span className="text-text-secondary">{it.quantity} sold</span>
              </div>
              <div className="ml-7 mt-1 h-1.5 overflow-hidden rounded-full bg-surface-muted">
                <div className="h-full rounded-full bg-gradient-to-r from-pink-500 to-orange-400" style={{ width: `${(it.quantity / max) * 100}%` }} />
              </div>
            </li>
          ))}
        </ul>
      </Card>
    </Link>
  )
}

// ---- Staff, stock, khata, watch, customers ------------------------------

const STAFF_STATUS: Record<string, { label: string; dot: string; text: string }> = {
  present: { label: 'In', dot: 'bg-emerald-500', text: 'text-emerald-700' },
  late: { label: 'Late', dot: 'bg-amber-500', text: 'text-amber-700' },
  half_day: { label: 'Half day', dot: 'bg-amber-400', text: 'text-amber-700' },
  not_in: { label: 'Not in', dot: 'bg-rose-500', text: 'text-rose-700' },
  absent: { label: 'Absent', dot: 'bg-rose-500', text: 'text-rose-700' },
  yet: { label: 'Not yet', dot: 'bg-slate-300', text: 'text-text-secondary' },
  leave: { label: 'Leave', dot: 'bg-sky-400', text: 'text-sky-700' },
  week_off: { label: 'Week off', dot: 'bg-sky-300', text: 'text-sky-700' },
}

function StaffCard({ staff, byStaff }: { staff: NonNullable<TodayData['staff']>; byStaff?: NonNullable<TodayData['money']>['byStaff'] }) {
  const parts = [
    { n: staff.present - staff.late, c: 'bg-emerald-500' },
    { n: staff.late, c: 'bg-amber-500' },
    { n: staff.notIn, c: 'bg-rose-500' },
    { n: staff.yet, c: 'bg-slate-300' },
    { n: staff.leave, c: 'bg-sky-400' },
  ]
  const sellers = (byStaff ?? []).filter((s) => s.taken > 0).sort((a, b) => b.takenAmount - a.takenAmount).slice(0, 4)

  return (
    <Link to={ROUTES.owner.staff} className="block rounded-[20px]">
      <Card padding="md" interactive className="h-full">
        <div className="mb-2 flex items-center justify-between">
          <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
            <UserCheck className="size-5 text-emerald-600" aria-hidden /> Staff today
          </h3>
          <span className="rounded-full bg-emerald-100 px-2.5 py-0.5 text-small font-bold text-emerald-800">
            {staff.present}/{staff.total} in
          </span>
        </div>
        <div className="flex h-2 overflow-hidden rounded-full bg-surface-muted">
          {parts.map((p, i) => p.n > 0 && <div key={i} className={p.c} style={{ width: `${(p.n / Math.max(1, staff.total)) * 100}%` }} />)}
        </div>
        <ul className="mt-3 space-y-2">
          {staff.people.slice(0, 6).map((p: StaffToday) => {
            const s = STAFF_STATUS[p.status] ?? STAFF_STATUS.yet
            return (
              <li key={p.id} className="flex items-center gap-2.5">
                <span className="relative grid size-8 shrink-0 place-items-center rounded-full bg-surface-muted text-small font-bold text-foreground">
                  {p.name.charAt(0).toUpperCase()}
                  <span className={cn('absolute -bottom-0.5 -right-0.5 size-3 rounded-full ring-2 ring-card', s.dot)} aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block truncate text-caption font-semibold text-foreground">{p.name}</span>
                  <span className="block truncate text-small capitalize text-text-secondary">{p.role.replace('_', ' ')}</span>
                </span>
                <span className={cn('text-right text-small font-semibold', s.text)}>
                  {s.label}
                  {p.checkIn && <span className="block font-normal text-text-secondary">{time(p.checkIn)}{p.lateMinutes > 0 ? ` · ${p.lateMinutes}m late` : ''}</span>}
                </span>
              </li>
            )
          })}
        </ul>
        {sellers.length > 0 && (
          <>
            <p className="mb-1.5 mt-4 text-small font-bold uppercase tracking-wide text-text-muted">Bills taken today</p>
            <ul className="space-y-1">
              {sellers.map((s) => (
                <li key={s.name} className="flex items-center justify-between text-small">
                  <span className="truncate text-text-secondary">{s.name}{s.isOwner ? ' (you)' : ''} · {s.taken}</span>
                  <span className="font-bold text-foreground">{money(s.takenAmount)}</span>
                </li>
              ))}
            </ul>
          </>
        )}
      </Card>
    </Link>
  )
}

function StockCard({ stock, menu }: { stock: NonNullable<TodayData['stock']> | null; menu: TodayData['menu'] }) {
  return (
    <Card padding="md" className="h-full">
      {stock && (
        <Link to={ROUTES.owner.rawStock} className="block">
          <div className="mb-2 flex items-center justify-between">
            <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
              <Boxes className="size-5 text-rose-600" aria-hidden /> Running low
            </h3>
            <span className={cn('rounded-full px-2.5 py-0.5 text-small font-bold', stock.low > 0 ? 'bg-rose-100 text-rose-700' : 'bg-emerald-100 text-emerald-800')}>
              {stock.low > 0 ? `${stock.low} of ${stock.materials}` : 'All stocked'}
            </span>
          </div>
          {stock.list.length === 0 ? (
            <p className="text-caption text-text-secondary">Every raw material is above its low mark.</p>
          ) : (
            <ul className="space-y-2.5">
              {stock.list.map((m) => {
                const pct = m.lowAt > 0 ? Math.max(0, Math.min(100, (m.qty / m.lowAt) * 100)) : 0
                return (
                  <li key={m.id}>
                    <div className="flex items-center justify-between text-caption">
                      <span className="truncate font-semibold text-foreground">{m.name}</span>
                      <span className={cn('font-bold', m.qty <= 0 ? 'text-rose-600' : 'text-amber-700')}>
                        {m.qty <= 0 ? 'Out' : `${m.qty} ${m.unit}`}
                        <span className="font-normal text-text-muted"> / {m.lowAt} {m.unit}</span>
                      </span>
                    </div>
                    <div className="mt-1 h-1.5 overflow-hidden rounded-full bg-rose-100">
                      <div className={cn('h-full rounded-full', m.qty <= 0 ? 'bg-rose-600' : 'bg-gradient-to-r from-rose-500 to-amber-400')} style={{ width: `${Math.max(4, pct)}%` }} />
                    </div>
                  </li>
                )
              })}
            </ul>
          )}
        </Link>
      )}
      {menu.soldOut > 0 && (
        <Link to={ROUTES.owner.products} className={cn('block', stock && 'mt-4 border-t border-border/60 pt-3')}>
          <p className="flex items-center gap-1.5 text-caption font-bold text-foreground">
            <PackageX className="size-4 text-orange-600" aria-hidden /> {menu.soldOut} {menu.soldOut === 1 ? 'dish' : 'dishes'} sold out on the menu
          </p>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {menu.soldOutNames.map((n) => (
              <span key={n} className="rounded-full bg-orange-100 px-2 py-0.5 text-small font-semibold text-orange-800">{n}</span>
            ))}
          </div>
        </Link>
      )}
    </Card>
  )
}

function KhataCard({ khata }: { khata: NonNullable<TodayData['khata']> }) {
  return (
    <Link to={ROUTES.owner.khata} className="block rounded-[20px]">
      <Card padding="md" interactive className="h-full bg-gradient-to-br from-amber-50 to-orange-50">
        <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
          <NotebookPen className="size-5 text-amber-600" aria-hidden /> Khata (udhaar)
        </h3>
        <p className="mt-2 text-title font-extrabold text-amber-800">{money(khata.totalDue)}</p>
        <p className="text-small text-text-secondary">
          {khata.people === 0 ? 'No one owes you' : `${khata.people} ${khata.people === 1 ? 'customer owes' : 'customers owe'} you`}
        </p>
        {khata.top.length > 0 && (
          <ul className="mt-3 space-y-1.5">
            {khata.top.map((c) => (
              <li key={c.phone} className="flex items-center justify-between rounded-xl bg-white/70 px-3 py-2 text-caption">
                <span className="truncate font-semibold text-foreground">{c.name ?? c.phone}</span>
                <span className="font-bold text-amber-800">{money(c.balance)}</span>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </Link>
  )
}

function WatchCard({ money: m }: { money: NonNullable<TodayData['money']> }) {
  const rows = [
    { label: 'Cancelled bills', value: `${m.cancelled?.orders ?? 0} · ${money(m.cancelled?.amount ?? 0)}`, warn: (m.cancelled?.orders ?? 0) > 0 },
    { label: 'Discounts given', value: money(m.discounts ?? 0), warn: (m.discounts ?? 0) > 0 },
    { label: 'GST collected', value: money(m.tax ?? 0), warn: false },
  ]
  return (
    <Link to={ordersTab('cancelled')} className="block rounded-[20px]">
      <Card padding="md" interactive className="h-full">
        <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
          <AlertTriangle className="size-5 text-orange-500" aria-hidden /> Keep an eye on
        </h3>
        <ul className="mt-3 space-y-2">
          {rows.map((r) => (
            <li key={r.label} className="flex items-center justify-between rounded-xl bg-surface-muted px-3 py-2 text-caption">
              <span className="text-text-secondary">{r.label}</span>
              <span className={cn('font-bold', r.warn ? 'text-orange-700' : 'text-foreground')}>{r.value}</span>
            </li>
          ))}
        </ul>
      </Card>
    </Link>
  )
}

function CustomersCard({ customers: c }: { customers: NonNullable<TodayData['customers']> }) {
  const tiles = [
    { label: 'New today', value: c.newToday, tone: 'bg-cyan-50 text-cyan-800' },
    { label: 'Visits', value: c.visitsToday, tone: 'bg-violet-50 text-violet-800' },
    { label: 'Followers', value: c.followers, tone: 'bg-pink-50 text-pink-800' },
  ]
  return (
    <Link to={ROUTES.owner.reviews} className="block rounded-[20px]">
      <Card padding="md" interactive className="h-full">
        <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
          <Users className="size-5 text-cyan-600" aria-hidden /> Customers
        </h3>
        <div className="mt-3 grid grid-cols-3 gap-2">
          {tiles.map((t) => (
            <div key={t.label} className={cn('rounded-xl p-2 text-center', t.tone)}>
              <p className="text-body-lg font-extrabold">{t.value}</p>
              <p className="text-[11px] font-semibold leading-tight">{t.label}</p>
            </div>
          ))}
        </div>
        <div className="mt-3 flex items-center gap-2 text-caption">
          <Star className="size-4 fill-amber-400 text-amber-400" aria-hidden />
          <span className="font-bold text-foreground">{c.reviews > 0 ? c.rating.toFixed(1) : '–'}</span>
          <span className="text-text-secondary">
            {c.reviews} {c.reviews === 1 ? 'review' : 'reviews'}
            {c.reviewsToday > 0 ? ` · ${c.reviewsToday} today` : ''}
          </span>
        </div>
        {c.latestReview?.comment && (
          <p className="mt-2 line-clamp-2 rounded-xl bg-surface-muted px-3 py-2 text-small italic text-text-secondary">
            “{c.latestReview.comment}” — {c.latestReview.name ?? 'Customer'}
          </p>
        )}
      </Card>
    </Link>
  )
}

function AlertsCard({ alerts }: { alerts: NonNullable<TodayData['alerts']> }) {
  return (
    <Link to={ROUTES.owner.alerts} className="block h-full rounded-[20px]">
    <Card padding="md" interactive className="h-full">
      <h3 className="flex items-center gap-2 text-body font-bold text-foreground">
        <BellRing className="size-5 text-rose-500" aria-hidden /> Alerts
        <span className="rounded-full bg-rose-100 px-2 py-0.5 text-small font-bold text-rose-700">{alerts.unread} new</span>
      </h3>
      <ul className="mt-3 space-y-1.5">
        {alerts.latest.map((a, i) => (
          <li key={i} className="flex items-start gap-2 text-caption">
            <span className={cn('mt-1.5 size-2 shrink-0 rounded-full', a.severity === 'critical' || a.severity === 'high' ? 'bg-rose-500' : 'bg-amber-400')} aria-hidden />
            <span className="min-w-0 flex-1 text-foreground">{a.title}</span>
            <span className="shrink-0 text-small text-text-muted">{time(a.at)}</span>
          </li>
        ))}
      </ul>
    </Card>
    </Link>
  )
}
