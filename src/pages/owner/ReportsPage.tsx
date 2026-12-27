import { useEffect, useMemo, useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Link, useSearchParams } from 'react-router-dom'
import { ArrowDownLeft, ArrowUpRight, Ban, CalendarDays, Download, Eye, EyeOff, FileSpreadsheet, FileText, NotebookPen, ReceiptText, TicketCheck, Wallet } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { useAccess } from '@/features/owner/staffAccess'
import { FilterChip as Chip } from '@/features/owner/components/FilterChip'
import { ReadyReports } from '@/features/owner/components/ReadyReports'
import { cn } from '@/utils/cn'

type Kind = 'all' | 'sales' | 'cash' | 'cash_in' | 'cash_out' | 'khata' | 'cancelled'
type Method = '' | 'cash' | 'upi' | 'card' | 'credit' | 'app' | 'online'

interface Row {
  id: string
  /** What to hide: the whole bill ("order:…"), a cash entry or a khata payment. */
  hideId: string
  orderId: string | null
  at: string
  date: string
  time: string
  kind: 'sale' | 'cash_in' | 'cash_out' | 'khata' | 'cancelled'
  kindLabel: string
  title: string
  detail: string
  invoiceNo: string | null
  method: Method | null
  methodLabel: string | null
  amount: number
  billTotal: number | null
  in: number
  out: number
  by: string | null
}

interface Day {
  date: string
  orders?: number
  sales?: number
  cash: number
  upi?: number
  card?: number
  credit?: number
  app?: number
  online?: number
  discounts?: number
  cancelled?: number
  cashIn: number
  cashOut: number
  opening: number
  expected: number
  counted: number | null
  difference: number | null
  closed: boolean
  closedBy: string | null
}

interface Summary {
  orders?: number
  sales?: number
  averageBill?: number
  discounts?: number
  tax?: number
  byMethod?: Record<Exclude<Method, ''>, number>
  cashSales: number
  cashIn: number
  cashOut: number
  khataReceived?: number
  khataReceivedCash: number
  netCash: number
  cancelled?: { orders: number; amount: number }
  filtered: { count: number; in: number; out: number; amount: number }
}

interface History {
  from: string
  to: string
  today: string
  full: boolean
  summary: Summary
  days: Day[]
  staff: { id: string; name: string }[]
  /** Entries this shop has hidden, all dates. */
  hiddenTotal?: number
  rows: Row[]
  meta: { page: number; perPage: number; total: number; lastPage: number }
}

const money = (n: number | null | undefined) =>
  n == null ? '—' : `${n < 0 ? '−' : ''}₹${Math.abs(n).toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/** Y-m-d plus n days, without time zones getting in the way. */
function shift(date: string, days: number): string {
  const d = new Date(`${date}T00:00:00Z`)
  d.setUTCDate(d.getUTCDate() + days)
  return d.toISOString().slice(0, 10)
}
const monthStart = (date: string) => `${date.slice(0, 8)}01`
const niceDate = (date: string) =>
  new Date(`${date}T00:00:00Z`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })

const PRESETS = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: 'Last 7 days' },
  { key: 'month', label: 'This month' },
  { key: 'lastMonth', label: 'Last month' },
  { key: 'custom', label: 'Pick dates' },
] as const
type Preset = (typeof PRESETS)[number]['key']

function range(preset: Preset, today: string): [string, string] {
  switch (preset) {
    case 'yesterday':
      return [shift(today, -1), shift(today, -1)]
    case '7d':
      return [shift(today, -6), today]
    case 'month':
      return [monthStart(today), today]
    case 'lastMonth': {
      const end = shift(monthStart(today), -1)
      return [monthStart(end), end]
    }
    default:
      return [today, today]
  }
}

const KINDS: { key: Kind; label: string }[] = [
  { key: 'all', label: 'Everything' },
  { key: 'sales', label: 'Bills paid' },
  { key: 'cash', label: 'Cash drawer' },
  { key: 'cash_in', label: 'Cash in' },
  { key: 'cash_out', label: 'Cash out' },
  { key: 'khata', label: 'Khata' },
  { key: 'cancelled', label: 'Cancelled' },
]
const CASH_KINDS: Kind[] = ['cash', 'cash_in', 'cash_out']

const METHODS: { key: Method; label: string }[] = [
  { key: '', label: 'Any way of paying' },
  { key: 'cash', label: 'Cash' },
  { key: 'upi', label: 'UPI' },
  { key: 'card', label: 'Card' },
  { key: 'app', label: 'Paid in app' },
  { key: 'credit', label: 'Khata (udhaar)' },
  { key: 'online', label: 'Other online' },
]

const KIND_STYLE: Record<Row['kind'], { cls: string; icon: typeof ReceiptText }> = {
  sale: { cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: ReceiptText },
  cash_in: { cls: 'bg-sky-50 text-sky-700 ring-sky-200', icon: ArrowDownLeft },
  cash_out: { cls: 'bg-rose-50 text-rose-700 ring-rose-200', icon: ArrowUpRight },
  khata: { cls: 'bg-amber-50 text-amber-700 ring-amber-200', icon: NotebookPen },
  cancelled: { cls: 'bg-slate-100 text-slate-600 ring-slate-200', icon: Ban },
}

/** Hidden transactions: what the shop hid from its reports, to show again. */
export function HiddenTransactionsPage() {
  return <ReportsPage hidden />
}

/**
 * Reports & history: every money entry for any days, with filters (cash in,
 * cash out, way of paying, staff), a day-by-day report with the cash count,
 * and the same as a PDF or Excel file.
 *
 * Entries can be hidden — one by one or ticked together. Hidden ones leave
 * the list, the totals and the files, and wait in Hidden transactions
 * (`hidden`), from where they can be shown again.
 */
export function ReportsPage({ hidden = false }: { hidden?: boolean } = {}) {
  usePageTitle(hidden ? 'Hidden transactions' : 'Reports & history')
  const qc = useQueryClient()
  const { canOpen } = useAccess()
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [preset, setPreset] = useState<Preset>('today')
  const [custom, setCustom] = useState<[string, string] | null>(null)
  const [kind, setKind] = useState<Kind>('all')
  const [method, setMethod] = useState<Method>('')
  const [staff, setStaff] = useState('')
  const [view, setView] = useState<'transactions' | 'daily'>('transactions')
  const [page, setPage] = useState(1)
  const [today, setToday] = useState<string | null>(null)

  const [from, to] = useMemo<[string | undefined, string | undefined]>(() => {
    // "Today" is the server's business day: no dates needed (and no second load once it is known).
    if (!today || preset === 'today') return [undefined, undefined]
    if (preset === 'custom' && custom) return custom
    return range(preset, today)
  }, [preset, custom, today])

  // ?ready=1 (GST report on the More page) opens the ready reports straight away.
  const ready = useSearchParams()[0].get('ready') === '1'
  const params = { from, to, kind, method: method || undefined, staff: staff || undefined, hidden: hidden ? '1' : undefined }
  const history = useQuery({
    queryKey: ['owner', 'reports', 'history', params, page],
    queryFn: async () => {
      const q = new URLSearchParams()
      Object.entries(params).forEach(([k, v]) => v && q.set(k, v))
      q.set('page', String(page))
      q.set('perPage', '30')
      return apiClient.get<History>(`business/reports/history?${q.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const knownToday = history.data?.today
  useEffect(() => {
    if (knownToday) setToday(knownToday)
  }, [knownToday])

  const exportFile = useMutation({
    mutationFn: (input: { format: 'pdf' | 'xlsx'; report: 'transactions' | 'daily' }) =>
      apiClient.post<{ url: string; filename: string }>('business/reports/export', { ...input, ...params }),
    onSuccess: ({ url, filename }) => {
      const a = document.createElement('a')
      a.href = url
      a.download = filename
      a.rel = 'noopener'
      document.body.appendChild(a)
      a.click()
      a.remove()
      toast.success('Downloading', filename)
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  // Hide (or, in the hidden list, show again) the ticked entries.
  const hideMut = useMutation({
    mutationFn: (ids: string[]) => apiClient.post<{ changed: number }>('business/reports/hide', { ids, hide: !hidden }),
    onSuccess: (_, ids) => {
      toast.success(hidden ? `${ids.length === 1 ? 'Entry' : `${ids.length} entries`} back in reports` : `${ids.length === 1 ? 'Entry' : `${ids.length} entries`} hidden`, hidden ? undefined : 'See them in Hidden transactions.')
      setPicked(new Set())
      void qc.invalidateQueries({ queryKey: ['owner', 'reports'] })
    },
    onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
  })

  function pick<T>(set: (v: T) => void) {
    return (v: T) => {
      set(v)
      setPage(1)
      setPicked(new Set())
    }
  }

  if (history.isLoading && !history.data) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading reports" />
      </div>
    )
  }
  if (history.isError && !history.data) return <ErrorState onRetry={() => void history.refetch()} />

  const h = history.data!
  const s = h.summary
  const kinds = h.full ? KINDS : KINDS.filter((k) => CASH_KINDS.includes(k.key))
  const period = h.from === h.to ? niceDate(h.from) : `${niceDate(h.from)} – ${niceDate(h.to)}`

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-title font-bold text-foreground">
            {hidden && <EyeOff className="size-6 text-text-muted" aria-hidden />}
            {hidden ? 'Hidden transactions' : 'Reports & history'}
          </h1>
          {hidden && (
            <p className="text-caption text-text-secondary">
              These are left out of Reports, totals, PDF and Excel. Tick and press “Show again” to bring them back.
            </p>
          )}
          <p className="text-caption text-text-secondary">
            {period}
            {history.isFetching && <Spinner size={12} className="ml-2 inline-block" label="Updating" />}
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {!hidden && (
            <Link
              to={ROUTES.owner.cash}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-caption font-semibold text-text-secondary hover:bg-surface-muted"
            >
              <Wallet className="size-4" aria-hidden /> Cash in / out
            </Link>
          )}
          {!hidden && canOpen(ROUTES.owner.customerOffers) && (
            <Link
              to={ROUTES.owner.customerOffers}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-caption font-semibold text-text-secondary hover:bg-surface-muted"
            >
              <TicketCheck className="size-4" aria-hidden /> Customer offers
            </Link>
          )}
          {h.full && !hidden && (
            <Link
              to={ROUTES.owner.hiddenTransactions}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border px-3 text-caption font-semibold text-text-secondary hover:bg-surface-muted"
            >
              <EyeOff className="size-4" aria-hidden /> Hidden{h.hiddenTotal ? ` (${h.hiddenTotal})` : ''}
            </Link>
          )}
          {hidden && (
            <Link to={ROUTES.owner.reports} className="inline-flex h-9 items-center rounded-xl border border-border px-3 text-caption font-semibold text-text-secondary hover:bg-surface-muted">
              ← Reports & history
            </Link>
          )}
          {!hidden && (<>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<FileText className="size-4" />}
            isLoading={exportFile.isPending && exportFile.variables?.format === 'pdf'}
            onClick={() => exportFile.mutate({ format: 'pdf', report: view })}
          >
            PDF
          </Button>
          <Button
            variant="outline"
            size="sm"
            leftIcon={<FileSpreadsheet className="size-4" />}
            isLoading={exportFile.isPending && exportFile.variables?.format === 'xlsx'}
            onClick={() => exportFile.mutate({ format: 'xlsx', report: view })}
          >
            Excel
          </Button>
          </>)}
        </div>
      </header>

      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <CalendarDays className="size-4 text-text-muted" aria-hidden />
          {PRESETS.map((p) => (
            <Chip
              key={p.key}
              active={preset === p.key}
              onClick={() => {
                if (p.key === 'custom' && !custom) setCustom([h.from, h.to])
                pick(setPreset)(p.key)
              }}
            >
              {p.label}
            </Chip>
          ))}
          {preset === 'custom' && custom && (
            <span className="flex flex-wrap items-center gap-2">
              <Input
                type="date"
                className="h-9 w-40"
                value={custom[0]}
                max={h.today}
                aria-label="From date"
                onChange={(e) => e.target.value && pick(setCustom)([e.target.value, custom[1]])}
              />
              <span className="text-caption text-text-muted">to</span>
              <Input
                type="date"
                className="h-9 w-40"
                value={custom[1]}
                max={h.today}
                aria-label="To date"
                onChange={(e) => e.target.value && pick(setCustom)([custom[0], e.target.value])}
              />
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2">
          {kinds.map((k) => (
            <Chip key={k.key} active={kind === k.key} onClick={() => pick(setKind)(k.key)} tone="dark">
              {k.label}
            </Chip>
          ))}
          <div className="ml-auto flex flex-wrap gap-2">
            {h.full && (
              <select
                value={method}
                onChange={(e) => pick(setMethod)(e.target.value as Method)}
                aria-label="Way of paying"
                className="h-9 rounded-xl border border-border bg-surface px-3 text-caption"
              >
                {METHODS.map((m) => (
                  <option key={m.key} value={m.key}>
                    {m.label}
                  </option>
                ))}
              </select>
            )}
            {h.staff.length > 0 && (
              <select
                value={staff}
                onChange={(e) => pick(setStaff)(e.target.value)}
                aria-label="Staff"
                className="h-9 rounded-xl border border-border bg-surface px-3 text-caption"
              >
                <option value="">All staff</option>
                {h.staff.map((u) => (
                  <option key={u.id} value={u.id}>
                    {u.name}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>
      </Card>

      {!hidden && (<>
      <section className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-6">
        {h.full && s.sales != null && <Stat label="Sales" value={money(s.sales)} hint={`${s.orders} bills · avg ${money(s.averageBill)}`} strong />}
        {h.full && s.byMethod && (
          <>
            <Stat label="Cash" value={money(s.byMethod.cash)} />
            <Stat label="UPI" value={money(s.byMethod.upi)} />
            <Stat label="Card" value={money(s.byMethod.card)} />
            <Stat label="Paid in app" value={money(s.byMethod.app)} />
            <Stat label="Khata given" value={money(s.byMethod.credit)} hint={`received ${money(s.khataReceived)}`} />
          </>
        )}
        {!h.full && <Stat label="Cash sales" value={money(s.cashSales)} strong />}
        <Stat label="Cash in" value={money(s.cashIn)} hint={s.khataReceivedCash > 0 ? `incl. khata ${money(s.khataReceivedCash)}` : undefined} tone="sky" />
        <Stat label="Cash out" value={money(s.cashOut)} tone="rose" />
        <Stat label="Net cash" value={money(s.netCash)} hint="cash bills + in − out" tone="dark" />
        {h.full && (
          <>
            <Stat label="Discounts" value={money(s.discounts)} />
            <Stat label="GST" value={money(s.tax)} />
            <Stat label="Cancelled" value={money(s.cancelled?.amount)} hint={`${s.cancelled?.orders ?? 0} bills`} />
          </>
        )}
      </section>

      <div className="flex items-center gap-1 rounded-xl border border-border bg-surface p-1 sm:w-fit">
        {(['transactions', 'daily'] as const).map((v) => (
          <button
            key={v}
            type="button"
            onClick={() => setView(v)}
            className={cn(
              'flex-1 rounded-lg px-4 py-1.5 text-caption font-bold sm:flex-none',
              view === v ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:bg-surface-muted',
            )}
          >
            {v === 'transactions' ? `Transactions (${h.meta.total})` : 'Daily report'}
          </button>
        ))}
      </div>

      </>)}

      {h.full && !hidden && <ReadyReports from={h.from} to={h.to} startOpen={ready} />}

      {view === 'transactions' || hidden ? (
        <Transactions
          h={h}
          page={page}
          setPage={(p) => {
            setPage(p)
            setPicked(new Set())
          }}
          // Only someone who may see the reports can hide.
          select={h.full ? { picked, setPicked, hidden, busy: hideMut.isPending, run: (ids) => hideMut.mutate(ids) } : undefined}
        />
      ) : (
        <Daily h={h} />
      )}

      {!hidden && (
        <p className="flex items-center gap-1.5 text-small text-text-muted">
          <Download className="size-3.5" aria-hidden /> PDF and Excel follow the dates and filters above. Hidden entries are never in them. A khata
          sale and a cancelled bill are not money in.
        </p>
      )}
    </div>
  )
}

interface Selection {
  picked: Set<string>
  setPicked: (s: Set<string>) => void
  /** In the hidden list: the action shows entries again. */
  hidden: boolean
  busy: boolean
  run: (ids: string[]) => void
}

function Transactions({ h, page, setPage, select }: { h: History; page: number; setPage: (p: number) => void; select?: Selection }) {
  const f = h.summary.filtered
  if (h.rows.length === 0) {
    return (
      <Card padding="lg" className="text-center text-caption text-text-secondary">
        {select?.hidden ? 'Nothing hidden for these dates.' : 'Nothing for these dates and filters.'}
      </Card>
    )
  }
  const pageIds = [...new Set(h.rows.map((r) => r.hideId))]
  const allOn = !!select && pageIds.length > 0 && pageIds.every((id) => select.picked.has(id))
  const toggle = (id: string) => {
    if (!select) return
    const next = new Set(select.picked)
    if (next.has(id)) next.delete(id)
    else next.add(id)
    select.setPicked(next)
  }
  const ActionIcon = select?.hidden ? Eye : EyeOff
  const actionLabel = select?.hidden ? 'Show again' : 'Hide'
  return (
    <Card padding="none" className="overflow-hidden">
      {select && select.picked.size > 0 && (
        <div className="flex flex-wrap items-center gap-3 border-b border-border bg-slate-900 px-3 py-2 text-white">
          <span className="text-caption font-bold">{select.picked.size} selected</span>
          <button type="button" onClick={() => select.setPicked(new Set())} className="text-small text-white/70 underline">
            Clear
          </button>
          <Button
            size="sm"
            className="ml-auto border-0 bg-white font-bold text-slate-900 shadow-sm hover:bg-white/90 hover:text-slate-900"
            variant="outline"
            isLoading={select.busy}
            leftIcon={<ActionIcon className="size-4" />}
            onClick={() => select.run([...select.picked])}
          >
            {select.hidden ? 'Show again' : 'Hide selected'}
          </Button>
        </div>
      )}
      <div className="overflow-x-auto">
        <table className="w-full min-w-[760px] text-caption">
          <thead className="bg-surface-muted text-left text-small font-bold uppercase tracking-wide text-text-muted">
            <tr>
              {select && (
                <th className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={allOn}
                    aria-label="Select all on this page"
                    onChange={() => {
                      const next = new Set(select.picked)
                      pageIds.forEach((id) => (allOn ? next.delete(id) : next.add(id)))
                      select.setPicked(next)
                    }}
                  />
                </th>
              )}
              <th className="px-3 py-2">Time</th>
              <th className="px-3 py-2">Type</th>
              <th className="px-3 py-2">Bill / entry</th>
              <th className="px-3 py-2">Paid by</th>
              <th className="px-3 py-2 text-right">Money in</th>
              <th className="px-3 py-2 text-right">Money out</th>
              <th className="px-3 py-2">Staff</th>
              {select && <th className="px-3 py-2" />}
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {h.rows.map((r) => {
              const style = KIND_STYLE[r.kind]
              const Icon = style.icon
              return (
                <tr key={r.id} className={cn(r.kind === 'cancelled' && 'text-text-muted', select?.picked.has(r.hideId) && 'bg-primary/5')}>
                  {select && (
                    <td className="px-3 py-2">
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={select.picked.has(r.hideId)}
                        aria-label={`Select ${r.title}`}
                        onChange={() => toggle(r.hideId)}
                      />
                    </td>
                  )}
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.time}</td>
                  <td className="px-3 py-2">
                    <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-small font-bold ring-1', style.cls)}>
                      <Icon className="size-3" aria-hidden /> {r.kindLabel}
                    </span>
                  </td>
                  <td className="max-w-[320px] px-3 py-2">
                    <p className={cn('font-semibold text-foreground', r.kind === 'cancelled' && 'line-through')}>
                      {r.title}
                      {r.invoiceNo && <span className="ml-1 font-normal text-text-muted">· Inv {r.invoiceNo}</span>}
                    </p>
                    {r.detail && <p className="truncate text-small text-text-muted">{r.detail}</p>}
                  </td>
                  <td className="px-3 py-2">{r.methodLabel ?? '—'}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-emerald-700">{r.in > 0 ? money(r.in) : ''}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums text-rose-700">
                    {r.out > 0 ? money(r.out) : r.in <= 0 ? <span className="font-normal text-text-muted">{money(r.amount)}</span> : ''}
                  </td>
                  <td className="px-3 py-2 text-text-secondary">{r.by ?? '—'}</td>
                  {select && (
                    <td className="px-3 py-2 text-right">
                      <button
                        type="button"
                        disabled={select.busy}
                        onClick={() => select.run([r.hideId])}
                        title={select.hidden ? 'Bring back into reports' : 'Hide from reports, totals, PDF and Excel'}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-small font-semibold text-text-secondary hover:bg-surface-muted hover:text-foreground disabled:opacity-50"
                      >
                        <ActionIcon className="size-3.5" aria-hidden /> {actionLabel}
                      </button>
                    </td>
                  )}
                </tr>
              )
            })}
          </tbody>
          <tfoot className="bg-surface-muted font-bold">
            <tr>
              <td className="px-3 py-2" colSpan={select ? 5 : 4}>
                Total · {f.count} entries
              </td>
              <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{money(f.in)}</td>
              <td className="px-3 py-2 text-right tabular-nums text-rose-700">{money(f.out)}</td>
              <td />
              {select && <td />}
            </tr>
          </tfoot>
        </table>
      </div>
      {h.meta.lastPage > 1 && (
        <div className="flex items-center justify-between border-t border-border px-3 py-2 text-caption">
          <span className="text-text-muted">
            Page {page} of {h.meta.lastPage}
          </span>
          <div className="flex gap-2">
            <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <Button variant="outline" size="sm" disabled={page >= h.meta.lastPage} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        </div>
      )}
    </Card>
  )
}

function Daily({ h }: { h: History }) {
  return (
    <Card padding="none" className="overflow-hidden">
      <div className="overflow-x-auto">
        <table className="w-full min-w-[900px] text-caption">
          <thead className="bg-surface-muted text-left text-small font-bold uppercase tracking-wide text-text-muted">
            <tr>
              <th className="px-3 py-2">Day</th>
              {h.full && <th className="px-3 py-2 text-right">Bills</th>}
              {h.full && <th className="px-3 py-2 text-right">Sales</th>}
              <th className="px-3 py-2 text-right">Cash</th>
              {h.full && <th className="px-3 py-2 text-right">UPI</th>}
              {h.full && <th className="px-3 py-2 text-right">Card</th>}
              {h.full && <th className="px-3 py-2 text-right">App</th>}
              {h.full && <th className="px-3 py-2 text-right">Khata</th>}
              <th className="px-3 py-2 text-right">Cash in</th>
              <th className="px-3 py-2 text-right">Cash out</th>
              <th className="px-3 py-2 text-right">Counted</th>
              <th className="px-3 py-2 text-right">Diff.</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-border">
            {h.days.map((d) => (
              <tr key={d.date} className={cn(h.full && !d.orders && !d.cashIn && !d.cashOut && 'text-text-muted')}>
                <td className="whitespace-nowrap px-3 py-2 font-semibold">
                  {niceDate(d.date)}
                  {d.date === h.today && <span className="ml-1 rounded bg-primary/10 px-1 text-small text-primary">today</span>}
                </td>
                {h.full && <td className="px-3 py-2 text-right tabular-nums">{d.orders}</td>}
                {h.full && <td className="px-3 py-2 text-right font-bold tabular-nums">{money(d.sales)}</td>}
                <td className="px-3 py-2 text-right tabular-nums">{money(d.cash)}</td>
                {h.full && <td className="px-3 py-2 text-right tabular-nums">{money(d.upi)}</td>}
                {h.full && <td className="px-3 py-2 text-right tabular-nums">{money(d.card)}</td>}
                {h.full && <td className="px-3 py-2 text-right tabular-nums">{money(d.app)}</td>}
                {h.full && <td className="px-3 py-2 text-right tabular-nums">{money(d.credit)}</td>}
                <td className="px-3 py-2 text-right tabular-nums text-sky-700">{money(d.cashIn)}</td>
                <td className="px-3 py-2 text-right tabular-nums text-rose-700">{money(d.cashOut)}</td>
                <td className="px-3 py-2 text-right tabular-nums">
                  {d.closed ? money(d.counted) : <span className="text-small text-text-muted">not closed</span>}
                </td>
                <td
                  className={cn(
                    'px-3 py-2 text-right font-bold tabular-nums',
                    d.difference == null ? 'text-text-muted' : d.difference < 0 ? 'text-rose-700' : d.difference > 0 ? 'text-amber-700' : 'text-emerald-700',
                  )}
                >
                  {d.difference == null ? '—' : d.difference === 0 ? 'OK' : money(d.difference)}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </Card>
  )
}

function Stat({ label, value, hint, strong, tone }: { label: string; value: string; hint?: string; strong?: boolean; tone?: 'sky' | 'rose' | 'dark' }) {
  return (
    <Card
      padding="sm"
      className={cn(
        strong && 'border-primary/30 bg-primary/5',
        tone === 'sky' && 'border-sky-200 bg-sky-50',
        tone === 'rose' && 'border-rose-200 bg-rose-50',
        tone === 'dark' && 'border-slate-800 bg-slate-800 text-white',
      )}
    >
      <p className={cn('text-small font-semibold', tone === 'dark' ? 'text-slate-300' : 'text-text-muted')}>
        {tone === 'dark' && <Wallet className="mr-1 inline size-3" aria-hidden />}
        {label}
      </p>
      <p className="text-body font-extrabold tabular-nums">{value}</p>
      {hint && <p className={cn('text-small', tone === 'dark' ? 'text-slate-400' : 'text-text-muted')}>{hint}</p>}
    </Card>
  )
}
