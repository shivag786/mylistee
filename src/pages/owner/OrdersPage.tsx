import { useMemo } from 'react'
import { useSearchParams } from 'react-router-dom'
import { keepPreviousData, useQuery } from '@tanstack/react-query'
import { Bell, BellOff, ChevronLeft, ChevronRight, ClipboardList, Search, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { OrderCard } from '@/features/owner/components/OrderCard'
import { useOwnerOrders, useOrderStatus } from '@/features/owner/hooks/useOrders'
import { ownerOrderService, type OrderFilters } from '@/features/owner/services/orderService'
import { useOrderSound, setOrderSound } from '@/features/owner/orderSound'
import { istDate } from '@/features/owner/orderStage'
import { SERVICE_META, SERVICE_TYPES } from '@/features/orders/serviceTypes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { armBeep, beep } from '@/utils/beep'
import { cn } from '@/utils/cn'
import type { Order, OrderStatusKey, PaymentInput, PaymentMethodKey } from '@/features/owner/orderTypes'
import { OrderAlertsBanner } from '@/features/owner/components/OrderAlertsBanner'

const TABS = [
  { value: 'active', label: 'Active' },
  { value: 'completed', label: 'Paid' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'all', label: 'All' },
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
    const hay = [order.token, order.serial, order.tableLabel, order.customerName].filter(Boolean).join(' ').toLowerCase()
    if (!hay.includes(q)) return false
  }
  return true
}

export function OrdersPage() {
  usePageTitle('Orders')
  // Every filter lives in the address, so the dashboard links straight to
  // "cash today" (/business/orders?tab=completed&payment=cash) and a refresh
  // keeps what was picked.
  const [params, setParams] = useSearchParams()
  const pick = <T extends string>(key: string, allowed: readonly string[], fallback: T): T => {
    const v = params.get(key) ?? ''
    return (allowed.includes(v) ? v : fallback) as T
  }
  const tab = pick<string>('tab', TABS.map((t) => t.value), 'active')
  // An order still open from last night must never drop out of the queue, so
  // the live tab looks at every date unless a day is picked.
  const defaultRange: Range = tab === 'active' ? 'any' : 'today'
  const range = pick<Range>('range', RANGES.map((r) => r.value), defaultRange)
  const payment = pick<string>('payment', PAYMENTS.map((p) => p.value), '')
  const service = pick<string>('service', SERVICE_TYPES, '')
  const source = pick<string>('source', SOURCES.map((s) => s.value), '')
  const q = params.get('q') ?? ''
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
  }
  const history = useQuery({
    queryKey: ['owner', 'orders', 'search', filters, page],
    queryFn: () => ownerOrderService.search(filters, page),
    enabled: !isLive,
    placeholderData: keepPreviousData,
  })

  // First come, first served: the oldest order waiting sits on top.
  const queue = useMemo(
    () =>
      [...(live.data ?? [])]
        .filter((o) => matches(o, { range, payment, service, source, q }))
        .sort((a, b) => new Date(a.placedAt ?? a.createdAt ?? 0).getTime() - new Date(b.placedAt ?? b.createdAt ?? 0).getTime()),
    [live.data, range, payment, service, source, q],
  )

  const shown = isLive ? queue : (history.data?.items ?? [])
  const meta = history.data?.meta
  const isLoading = isLive ? live.isLoading : history.isLoading
  const isError = isLive ? live.isError && !live.data : history.isError && !history.data
  const shownTotal = shown.filter((o) => o.status !== 'cancelled').reduce((s, o) => s + o.total, 0)
  const filtered = Boolean(payment || service || source || q) || range !== defaultRange

  function handleAction(id: string, next: Exclude<OrderStatusKey, 'placed'>, paymentMethod?: PaymentMethodKey, payment?: PaymentInput) {
    status.mutate(
      { id, status: next, paymentMethod, payment },
      { onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic) },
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
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Orders</h1>
          <p className="text-caption text-text-secondary">
            {isLive ? 'Live queue — the oldest order is on top. New orders appear by themselves.' : 'Newest first, page by page.'}
          </p>
        </div>
        <Button
          variant="outline"
          size="sm"
          title="Rings for orders customers place from the app, a link or a table QR — not for bills made here at the counter."
          leftIcon={soundOn ? <Bell className="size-4" /> : <BellOff className="size-4" />}
          onClick={toggleSound}
        >
          Customer order sound {soundOn ? 'on' : 'off'}
        </Button>
      </header>

      <OrderAlertsBanner />

      <div className="space-y-3 rounded-2xl border border-border bg-surface p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <Tabs value={tab} onValueChange={(v) => set({ tab: v === 'active' ? '' : v, range: '' })}>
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
          <div className="relative w-full sm:w-64">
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

        <div className="flex flex-wrap items-center gap-2">
          <div className="inline-flex flex-wrap rounded-full border border-border bg-background p-0.5">
            {RANGES.map((r) => (
              <button
                key={r.value}
                type="button"
                onClick={() => set({ range: r.value === defaultRange ? '' : r.value })}
                className={cn(
                  'rounded-full px-3 py-1 text-caption font-medium transition-colors',
                  range === r.value ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:text-foreground',
                )}
              >
                {r.label}
              </button>
            ))}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {PAYMENTS.slice(1).map((p) => (
              <button
                key={p.value}
                type="button"
                onClick={() => set({ payment: payment === p.value ? '' : p.value })}
                className={cn(
                  'rounded-full border px-3 py-1 text-caption font-semibold transition-colors',
                  payment === p.value ? 'border-foreground bg-foreground text-background' : 'border-border text-text-secondary hover:border-foreground/40',
                )}
              >
                {p.label}
              </button>
            ))}
          </div>
          <select className={select} value={service} onChange={(e) => set({ service: e.target.value })} aria-label="Order type">
            <option value="">Every order type</option>
            {SERVICE_TYPES.map((s) => (
              <option key={s} value={s}>
                {SERVICE_META[s].label}
              </option>
            ))}
          </select>
          <select className={select} value={source} onChange={(e) => set({ source: e.target.value })} aria-label="Who placed it">
            {SOURCES.map((s) => (
              <option key={s.value} value={s.value}>
                {s.label}
              </option>
            ))}
          </select>
          {filtered && (
            <Button variant="ghost" size="sm" leftIcon={<X className="size-4" />} onClick={() => setParams(tab === 'active' ? {} : { tab }, { replace: true })}>
              Clear filters
            </Button>
          )}
        </div>
      </div>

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
      ) : (
        <div className={cn('grid gap-4 sm:grid-cols-2 xl:grid-cols-3', history.isPlaceholderData && 'opacity-60')}>
          {shown.map((order) => (
            <OrderCard
              key={order.id}
              order={order}
              onAction={handleAction}
              busy={status.isPending}
              openBills={isLive ? (live.data ?? []).filter((o) => o.id !== order.id && o.status === 'confirmed' && !o.paidOnline) : []}
            />
          ))}
        </div>
      )}

      {!isLive && meta && meta.lastPage > 1 && (
        <nav className="flex items-center justify-center gap-3 pt-2" aria-label="Pages">
          <Button variant="outline" size="sm" leftIcon={<ChevronLeft className="size-4" />} disabled={page <= 1} onClick={() => set({ page: String(page - 1) })}>
            Newer
          </Button>
          <span className="text-caption text-text-secondary">
            Page {meta.currentPage} of {meta.lastPage}
          </span>
          <Button variant="outline" size="sm" rightIcon={<ChevronRight className="size-4" />} disabled={page >= meta.lastPage} onClick={() => set({ page: String(page + 1) })}>
            Older
          </Button>
        </nav>
      )}
    </div>
  )
}
