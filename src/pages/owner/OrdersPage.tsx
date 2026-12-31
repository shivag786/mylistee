import { useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { ArrowDownWideNarrow, ArrowUpNarrowWide, Bell, BellOff, ChevronLeft, ChevronRight, ChevronDown, ClipboardList, Search, SlidersHorizontal, X } from 'lucide-react'
import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { OrderCard } from '@/features/owner/components/OrderCard'
import { UpiChecksPanel } from '@/features/owner/components/UpiChecks'
import { CompleteAllOrders } from '@/features/owner/components/CompleteAllOrders'
import { OrderListHeader, OrderListRow } from '@/features/owner/components/OrderListRow'
import { useOwnerOrders, useOrderStatus } from '@/features/owner/hooks/useOrders'
import { ownerOrderService, type OrderFilters, type OrderSummary } from '@/features/owner/services/orderService'
import { useOrderSound, setOrderSound } from '@/features/owner/orderSound'
import { istDate, orderPhone } from '@/features/owner/orderStage'
import { SERVICE_META, SERVICE_TYPES } from '@/features/orders/serviceTypes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useIsMobile } from '@/hooks/useIsMobile'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { armBeep, beep } from '@/utils/beep'
import { cn } from '@/utils/cn'
import type { Order, OrderStatusKey, PaymentInput, PaymentMethodKey } from '@/features/owner/orderTypes'
import { OrderAlertsBanner } from '@/features/owner/components/OrderAlertsBanner'
import { useServiceSettings } from '@/features/owner/hooks/useServiceSettings'
import { useKotOnAccept, usePrintOrder } from '@/features/pos/usePrintOrder'
import { PosTopBar } from '@/features/owner/components/PosTopBar'

const TABS = [
  { value: 'all', label: 'All' },
  { value: 'active', label: 'Open' },
  { value: 'completed', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
] as const

const RANGES = [
  { value: 'today', label: 'Today' },
  { value: 'yesterday', label: 'Yesterday' },
  { value: 'week', label: '7 days' },
  { value: 'month', label: '30 days' },
  { value: 'any', label: 'Any date' },
] as const
type Range = (typeof RANGES)[number]['value']

const PAYMENTS = [
  { value: '', label: 'Any payment' },
  { value: 'cash', label: 'Cash' },
  { value: 'upi', label: 'UPI' },
  { value: 'card', label: 'Card' },
  { value: 'credit', label: 'Khata' },
  { value: 'online', label: 'Online' },
  { value: 'unpaid', label: 'Unpaid' },
] as const
type Payment = Exclude<(typeof PAYMENTS)[number]['value'], ''>

const SOURCES = [
  { value: '', label: 'Everyone' },
  { value: 'counter', label: 'Counter / POS' },
  { value: 'customer', label: 'Customer (app / QR)' },
] as const

const DAY = 86_400_000

/** from/to (Indian dates) for a range. */
function rangeDates(range: Range): { from?: string; to?: string } {
  const now = new Date()
  switch (range) {
    case 'today':
      return { from: istDate(now), to: istDate(now) }
    case 'yesterday': {
      const y = istDate(new Date(now.getTime() - DAY))
      return { from: y, to: y }
    }
    case 'week':
      return { from: istDate(new Date(now.getTime() - 6 * DAY)), to: istDate(now) }
    case 'month':
      return { from: istDate(new Date(now.getTime() - 29 * DAY)), to: istDate(now) }
    default:
      return {}
  }
}

/** The live queue filtered on the page: it is small and polled every few seconds. */
function matches(order: Order, f: { range: Range; payment: string; service: string; source: string; q: string }): boolean {
  const { from, to } = rangeDates(f.range)
  const day = istDate(new Date(order.placedAt ?? order.createdAt ?? Date.now()))
  if (from && day < from) return false
  if (to && day > to) return false
  if (f.service && order.serviceType !== f.service) return false
  if (f.source === 'counter' && order.source !== 'counter') return false
  if (f.source === 'customer' && order.source === 'counter') return false
  if (f.payment) {
    const method = f.payment === 'cash' ? 'cod' : f.payment
    if (f.payment === 'unpaid' ? Boolean(order.paymentMethod) : order.paymentMethod !== method) return false
  }
  const q = f.q.trim().toLowerCase()
  if (q) {
    const hay = [order.token, order.serial, order.tableLabel, order.customerName, orderPhone(order)].filter(Boolean).join(' ').toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

/** The timer ran out and the food isn't ready yet. */
function isLate(o: Order): boolean {
  return (
    (o.status === 'confirmed' || o.status === 'paid') &&
    o.kitchenStatus !== 'ready' &&
    Boolean(o.readyBy) &&
    new Date(o.readyBy!).getTime() < Date.now()
  )
}

export function OrdersPage() {
  usePageTitle('Order history')
  // Phones get short cards (tap for details) so more orders fit on the screen.
  const isMobile = useIsMobile()
  // Every filter lives in the address, so the dashboard links straight to
  // "cash today" (/business/orders?tab=completed&payment=cash) and a refresh
  // keeps what was picked.
  const [params, setParams] = useSearchParams()
  const pick = <T extends string>(key: string, allowed: readonly string[], fallback: T): T => {
    const v = params.get(key) ?? ''
    return (allowed.includes(v) ? v : fallback) as T
  }
  // Every bill of the day first (POS "Orders"); the live queue sits on Quick order.
  const tab = pick<string>('tab', TABS.map((t) => t.value), 'all')
  // An order still open from last night must never drop out of the queue, so
  // the live tab looks at every date unless a day is picked.
  const defaultRange: Range = tab === 'active' ? 'any' : 'today'
  const range = pick<Range>('range', RANGES.map((r) => r.value), defaultRange)
  const payment = pick<string>('payment', PAYMENTS.map((p) => p.value), '')
  const service = pick<string>('service', SERVICE_TYPES, '')
  const source = pick<string>('source', SOURCES.map((s) => s.value), '')
  const q = params.get('q') ?? ''
  // The live queue is first come, first served; history is newest first.
  // Either can be flipped.
  const defaultSort = tab === 'active' ? 'oldest' : 'newest'
  const sort = pick<'newest' | 'oldest'>('sort', ['newest', 'oldest'], defaultSort)
  const [moreOpen, setMoreOpen] = useState(false)
  // Phone: the search and filters fold away under one button.
  const [filtersOpen, setFiltersOpen] = useState(false)
  const page = Math.max(1, Number(params.get('page')) || 1)

  function set(changes: Record<string, string>) {
    const next = new URLSearchParams(params)
    for (const [k, v] of Object.entries(changes)) {
      if (v) next.set(k, v)
      else next.delete(k)
    }
    if (!('page' in changes)) next.delete('page')
    setParams(next, { replace: true })
  }

  const soundOn = useOrderSound()
  const live = useOwnerOrders('active')
  const status = useOrderStatus()
  const isLive = tab === 'active'

  const filters: OrderFilters = {
    status: tab === 'all' ? 'all' : tab,
    ...rangeDates(range),
    payment: (payment || undefined) as Payment | undefined,
    service: service || undefined,
    source: (source || undefined) as OrderFilters['source'],
    q: q || undefined,
    sort,
  }
  const history = useQuery({
    queryKey: ['owner', 'orders', 'search', filters, page],
    queryFn: () => ownerOrderService.search(filters, page),
    enabled: !isLive,
    placeholderData: keepPreviousData,
  })

  const queue = useMemo(() => {
    const at = (o: Order) => new Date(o.placedAt ?? o.createdAt ?? 0).getTime()
    return [...(live.data ?? [])]
      .filter((o) => matches(o, { range, payment, service, source, q }))
      .sort((a, b) => (sort === 'oldest' ? at(a) - at(b) : at(b) - at(a)))
      // Late orders (timer run out, not ready yet) go to the front.
      .sort((a, b) => Number(isLate(b)) - Number(isLate(a)))
  }, [live.data, range, payment, service, source, q, sort])

  const shown = isLive ? queue : (history.data?.items ?? [])
  const meta = history.data?.meta
  const isLoading = isLive ? live.isLoading : history.isLoading
  const isError = isLive ? live.isError && !live.data : history.isError && !history.data
  const shownTotal = shown.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)
  const filtered = Boolean(payment || service || source || q) || range !== defaultRange
  const extraCount = [payment, service, source].filter(Boolean).length

  // The shop's usual making time and late ring (staff without access: defaults).
  const serviceSettings = useServiceSettings()
  // The shop's services, for the POS bar's tabs; open orders per service for their counts.
  const modes = serviceSettings.data?.modes?.length ? serviceSettings.data.modes : ['pickup']
  const liveOf = (m: string) => (live.data ?? []).filter((o) => o.serviceType === m)
  const prepDefault = serviceSettings.data?.prepMinutes ?? 15
  const lateRing = serviceSettings.data?.lateRing ?? true
  const shopTimer = serviceSettings.data?.shopTimer ?? false
  const print = usePrintOrder()
  const kotOnAccept = useKotOnAccept()

  function handleAction(
    id: string,
    next: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
    reason?: string,
    prepMinutes?: number,
  ) {
    status.mutate(
      { id, status: next, paymentMethod, payment, reason, prepMinutes },
      {
        // Accepted: the kitchen ticket prints by itself only if the shop asked for it.
        onSuccess: (order) => {
          if (next === 'confirmed' && kotOnAccept(order)) void print(order, 'kot')
        },
        onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  function toggleSound() {
    const next = !soundOn
    setOrderSound(next)
    if (next) {
      armBeep()
      beep()
    }
  }

  const select = 'h-9 rounded-full border border-border bg-surface px-3 text-caption font-medium text-foreground'

  return (
    <div className="space-y-4">
      <PosTopBar modes={modes} active="orders" counts={(m) => ({ open: liveOf(m).length, fresh: liveOf(m).filter((o) => o.status === 'placed').length })} />
      <div className="flex flex-wrap items-center justify-between gap-2">
        <p className="text-caption text-text-secondary">
          {isLive ? 'Open orders right now. New ones appear by themselves.' : 'Every bill, filtered your way. Tap one for the whole order.'}
        </p>
        <div className="flex flex-wrap items-center gap-2">
        <CompleteAllOrders orders={isLive ? queue : (live.data ?? [])} />
        <Button
          variant="outline"
          size="sm"
          title="Rings for orders customers place from the app, a link or a table QR — not for bills made here at the counter."
          leftIcon={soundOn ? <Bell className="size-4" /> : <BellOff className="size-4" />}
          onClick={toggleSound}
        >
          <span className="hidden sm:inline">Customer order sound {soundOn ? 'on' : 'off'}</span>
          <span className="sm:hidden">Sound {soundOn ? 'on' : 'off'}</span>
        </Button>
        </div>
      </div>

      <OrderAlertsBanner />
      <UpiChecksPanel claims={!isLive} />

      <div className="space-y-2.5 rounded-2xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center gap-2">
          <Tabs value={tab} onValueChange={(v) => set({ tab: v === 'all' ? '' : v, range: '', sort: '' })}>
            <TabsList>
              {TABS.map((t) => (
                <TabsTrigger key={t.value} value={t.value}>
                  {t.label}
                  {t.value === 'active' && (live.data?.length ?? 0) > 0 && (
                    <span className="ml-1.5 rounded-full bg-primary px-1.5 text-[11px] font-bold text-primary-foreground">{live.data!.length}</span>
                  )}
                </TabsTrigger>
              ))}
            </TabsList>
          </Tabs>
          <button
            type="button"
            onClick={() => setFiltersOpen((o) => !o)}
            aria-expanded={filtersOpen}
            aria-label="Search and filters"
            className={cn(select, 'relative ml-auto inline-flex items-center gap-1 px-2.5 font-semibold md:hidden', (filtersOpen || filtered) && 'border-foreground')}
          >
            <Search className="size-4" aria-hidden />
            {filtered && <span className="size-2 rounded-full bg-primary" aria-label="Filters on" />}
            <ChevronDown className={cn('size-4 transition', filtersOpen && 'rotate-180')} aria-hidden />
          </button>
          <div className={cn('relative min-w-[12rem] flex-1', !filtersOpen && 'max-md:hidden')}>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input
              value={q}
              onChange={(e) => set({ q: e.target.value })}
              placeholder="Token, No., table or name"
              className="h-9 rounded-full pl-9"
              aria-label="Search orders"
            />
          </div>
        </div>

        <div className={cn('flex flex-wrap items-center gap-2', !filtersOpen && 'max-md:hidden')}>
          <select className={select} value={range} onChange={(e) => set({ range: e.target.value === defaultRange ? '' : e.target.value })} aria-label="Date">
            {RANGES.map((r) => (
              <option key={r.value} value={r.value}>
                {r.label}
              </option>
            ))}
          </select>
          <button
            type="button"
            onClick={() => {
              const next = sort === 'newest' ? 'oldest' : 'newest'
              set({ sort: next === defaultSort ? '' : next })
            }}
            className={cn(select, 'inline-flex items-center gap-1.5 font-semibold')}
            title="Change the order of the list"
          >
            {sort === 'newest' ? <ArrowDownWideNarrow className="size-4" aria-hidden /> : <ArrowUpNarrowWide className="size-4" aria-hidden />}
            {sort === 'newest' ? 'Latest first' : 'Oldest first'}
          </button>
          <button
            type="button"
            onClick={() => setMoreOpen((o) => !o)}
            aria-expanded={moreOpen}
            className={cn(select, 'inline-flex items-center gap-1.5 font-semibold', (moreOpen || extraCount > 0) && 'border-foreground')}
          >
            <SlidersHorizontal className="size-4" aria-hidden /> <span className="md:hidden">More filters</span><span className="max-md:hidden">Filters</span>
            {extraCount > 0 && <span className="rounded-full bg-foreground px-1.5 text-[11px] font-bold text-background">{extraCount}</span>}
          </button>
          {/* What is narrowing the list now, each one removable. */}
          {payment && <Chip label={PAYMENTS.find((p) => p.value === payment)?.label ?? payment} onClear={() => set({ payment: '' })} />}
          {service && <Chip label={SERVICE_META[service as keyof typeof SERVICE_META]?.label ?? service} onClear={() => set({ service: '' })} />}
          {source && <Chip label={SOURCES.find((x) => x.value === source)?.label ?? source} onClear={() => set({ source: '' })} />}
          {filtered && (
            <button
              type="button"
              onClick={() => setParams(tab === 'all' ? {} : { tab }, { replace: true })}
              className="ml-auto text-caption font-semibold text-text-secondary underline-offset-2 hover:text-foreground hover:underline"
            >
              Clear all
            </button>
          )}
        </div>

        {moreOpen && (
          <div className={cn('grid gap-3 rounded-xl bg-surface-muted/60 p-3 sm:grid-cols-3', !filtersOpen && 'max-md:hidden')}>
            <label className="space-y-1">
              <span className="text-small font-bold text-text-secondary">Payment</span>
              <select className={cn(select, 'w-full rounded-xl')} value={payment} onChange={(e) => set({ payment: e.target.value })}>
                {PAYMENTS.map((p) => (
                  <option key={p.value} value={p.value}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-small font-bold text-text-secondary">Order type</span>
              <select className={cn(select, 'w-full rounded-xl')} value={service} onChange={(e) => set({ service: e.target.value })}>
                <option value="">Every order type</option>
                {SERVICE_TYPES.map((s) => (
                  <option key={s} value={s}>
                    {SERVICE_META[s].label}
                  </option>
                ))}
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-small font-bold text-text-secondary">Placed by</span>
              <select className={cn(select, 'w-full rounded-xl')} value={source} onChange={(e) => set({ source: e.target.value })}>
                {SOURCES.map((x) => (
                  <option key={x.value} value={x.value}>
                    {x.label}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}
      </div>

      {!isLive && history.data?.meta.summary && <Totals summary={history.data.meta.summary} />}

      {!isLoading && !isError && shown.length > 0 && (
        <p className="text-caption text-text-secondary">
          <span className="font-semibold text-foreground">{isLive ? shown.length : (meta?.total ?? shown.length)} orders</span>
          {isLive ? ` · ₹${Math.round(shownTotal).toLocaleString('en-IN')} on screen` : ` · ₹${Math.round(shownTotal).toLocaleString('en-IN')} on this page`}
        </p>
      )}

      {isLoading ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading orders" />
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void (isLive ? live.refetch() : history.refetch())} />
      ) : shown.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="size-7" />}
          title={filtered ? 'No orders match' : isLive ? 'No active orders' : 'No orders today'}
          description={
            filtered
              ? 'Try another date or clear the filters.'
              : isLive
                ? 'When a customer or a waiter places an order, it shows up here.'
                : 'Pick another date above to look further back.'
          }
        />
      ) : !isLive ? (
        // Past orders: one line each, tap for the full order.
        <div className={cn('overflow-hidden rounded-2xl border border-border bg-surface', history.isPlaceholderData && 'opacity-60')}>
          <OrderListHeader />
          {shown.map((order) => (
            <OrderListRow
              key={order.id}
              order={order}
              onAction={handleAction}
              busy={status.isPending}
              prepDefault={prepDefault}
              lateRing={lateRing}
              shopTimer={shopTimer}
            />
          ))}
        </div>
      ) : (
        <div className="grid grid-cols-[repeat(auto-fill,minmax(min(100%,18rem),1fr))] items-start gap-3">
          {shown.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onAction={handleAction}
              busy={status.isPending}
              openBills={isLive ? (live.data ?? []).filter((o) => o.id !== order.id && o.status === 'confirmed' && !o.paidOnline) : []}
              compact={isMobile}
              prepDefault={prepDefault}
              lateRing={lateRing}
              shopTimer={shopTimer}
            />
          ))}
        </div>
      )}

      {!isLive && meta && meta.lastPage > 1 && (
        <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Pages">
          <Button variant="outline" size="sm" leftIcon={<ChevronLeft className="size-4" />} disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>
            Previous
          </Button>
          <span className="text-caption text-text-secondary">
            Page {meta.currentPage} of {meta.lastPage}
          </span>
          <Button variant="outline" size="sm" rightIcon={<ChevronRight className="size-4" />} disabled={page >= meta.lastPage} onClick={() => set({ page: String(page + 1) })}>
            Next
          </Button>
        </nav>
      )}
    </div>
  )
}

function Chip({ label, onClear }: { label: string; onClear: () => void }) {
  return (
    <span className="inline-flex h-8 items-center gap-1 rounded-full bg-foreground pl-3 pr-1 text-caption font-semibold text-background">
      {label}
      <button type="button" onClick={onClear} aria-label={`Remove ${label}`} className="grid size-6 place-items-center rounded-full hover:bg-background/20">
        <X className="size-3.5" />
      </button>
    </span>
  )
}

/** The day at a glance, over every page of the filtered list (from the server). */
function Totals({ summary }: { summary: OrderSummary }) {
  const pay = (...methods: string[]) => summary.payments.filter((p) => methods.includes(p.method))
  const sum = (rows: OrderSummary['payments']) => rows.reduce((s, p) => s + p.amount, 0)
  const count = (rows: OrderSummary['payments']) => rows.reduce((s, p) => s + p.orders, 0)
  const rupees = (n: number) => `₹${Math.round(n).toLocaleString('en-IN')}`
  const cash = pay('cash')
  const digital = pay('upi', 'card', 'online', 'app')
  const khata = pay('credit')
  const boxes = [
    { label: 'Orders', value: String(summary.orders), sub: 'not cancelled' },
    { label: 'Sales', value: rupees(summary.sales), sub: summary.orders ? `avg ${rupees(summary.sales / summary.orders)} a bill` : '—' },
    { label: 'Cash', value: rupees(sum(cash)), sub: `${count(cash)} bills` },
    { label: 'UPI / Card / Online', value: rupees(sum(digital)), sub: `${count(digital)} bills` },
    { label: 'Due & khata', value: rupees(summary.due + sum(khata)), sub: `${rupees(summary.due)} unpaid · ${rupees(sum(khata))} khata` },
  ]
  return (
    <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
      {boxes.map((b, i) => (
        <motion.div
          key={b.label}
          initial={{ opacity: 0, y: 6 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: i * 0.03 }}
          className={cn('rounded-2xl border border-border bg-surface px-4 py-3', i === 0 && 'max-sm:col-span-2')}
        >
          <p className="text-small font-semibold text-text-secondary">{b.label}</p>
          <p className="text-xl font-extrabold tabular-nums text-foreground">{b.value}</p>
          <p className="truncate text-small text-text-muted">{b.sub}</p>
        </motion.div>
      ))}
    </div>
  )
}
