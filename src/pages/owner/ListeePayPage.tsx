import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { BadgeIndianRupee, CalendarDays, CheckCircle2, Clock, FileSpreadsheet, Landmark, RotateCcw } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ListeePaySwitch } from '@/features/owner/components/ListeePaySwitch'
import { payoutDetail, type Payout, type PayoutStatus } from '@/features/payouts/payoutService'
import { ROUTES } from '@/constants/routes'
import { WhyListeePay } from '@/features/owner/components/WhyListeePay'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { usePageTitle } from '@/hooks/usePageTitle'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

type Status = 'all' | 'pending' | 'settled' | 'refunded'

interface PayRow {
  id: string
  at: string | null
  time: string | null
  what: string
  customer: string | null
  method: string | null
  paymentRef: string | null
  paid: number
  fee: number
  youGet: number
  refunded: number
  status: 'pending' | 'settled' | 'refunded'
  settledAt: string | null
  settlementRef: string | null
  payout?: Payout
}

interface Bank {
  open: boolean
  direct: boolean
  status: PayoutStatus | null
  active: boolean
  bankLast4: string | null
}

interface Box {
  paid: number
  youGet: number
  count: number
}

interface ListeePay {
  bank?: Bank
  /** The payment aggregator fee, in percent. */
  feePercent?: number
  summary: { today: Box; week: Box; month: Box; pending: { amount: number; count: number }; settledMonth: Box }
  period: { paid: number; fee: number; youGet: number; refunded: number; count: number }
  rows: PayRow[]
  meta: { page: number; perPage: number; total: number; lastPage: number }
}

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

const STATUS: Record<PayRow['status'], { label: string; cls: string; icon: typeof Clock }> = {
  pending: { label: 'Coming to bank', cls: 'bg-amber-50 text-amber-700 ring-amber-200', icon: Clock },
  settled: { label: 'In your bank', cls: 'bg-emerald-50 text-emerald-700 ring-emerald-200', icon: CheckCircle2 },
  refunded: { label: 'Refunded', cls: 'bg-slate-100 text-slate-600 ring-slate-200', icon: RotateCcw },
}

const FILTERS: { key: Status; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'pending', label: 'Coming to bank' },
  { key: 'settled', label: 'In bank' },
  { key: 'refunded', label: 'Refunded' },
]

/**
 * Listee Pay — the money customers paid this shop online (orders, cake and
 * table-booking advances): what they paid, the fee, what the shop gets, and
 * whether it has reached the shop's bank yet. Excel for the accountant.
 */
export function ListeePayPage() {
  usePageTitle('Listee Pay')
  const { data: business } = useOwnerBusiness()
  const [status, setStatus] = useState<Status>('all')
  const [from, setFrom] = useState('')
  const [to, setTo] = useState('')
  const [page, setPage] = useState(1)

  const params = { status, from: from || undefined, to: to || undefined }
  const q = useQuery({
    queryKey: ['owner', 'listee-pay', params, page],
    queryFn: () => {
      const u = new URLSearchParams({ status, page: String(page), perPage: '30' })
      if (from) u.set('from', from)
      if (to) u.set('to', to)
      return apiClient.get<ListeePay>(`business/listee-pay?${u.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const exportFile = useMutation({
    mutationFn: () => apiClient.post<{ url: string; filename: string }>('business/listee-pay/export', params),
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

  if (q.isLoading && !q.data) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading Listee Pay" />
      </div>
    )
  }
  if (q.isError && !q.data) return <ErrorState onRetry={() => void q.refetch()} />
  const d = q.data!
  const s = d.summary

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h1 className="flex items-center gap-2 text-title font-bold text-foreground">
            <BadgeIndianRupee className="size-6 text-primary" aria-hidden /> Listee Pay
            {q.isFetching && <Spinner size={12} label="Updating" />}
          </h1>
          <p className="text-caption text-text-secondary">Money your customers paid online, the fee, and when it reaches your bank.</p>
        </div>
        <Button variant="outline" size="sm" leftIcon={<FileSpreadsheet className="size-4" />} isLoading={exportFile.isPending} onClick={() => exportFile.mutate()}>
          Excel
        </Button>
      </header>

      {business && (
        <Card padding="none" elevation="soft" className="overflow-hidden">
          <ListeePaySwitch business={business} />
        </Card>
      )}
      {business?.listeePay && (!business.listeePay.on || business.listeePay.blocker) && <WhyListeePay business={business} />}

      {d.bank && <BankLine bank={d.bank} />}

      <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <BoxCard label="Today" box={s.today} />
        <BoxCard label="This week" box={s.week} />
        <BoxCard label="This month" box={s.month} />
        <Card padding="sm" className="border-amber-200 bg-amber-50">
          <p className="flex items-center gap-1 text-small font-semibold text-amber-700">
            <Clock className="size-3.5" aria-hidden /> Coming to your bank
          </p>
          <p className="text-title font-extrabold tabular-nums text-amber-900">{money(s.pending.amount)}</p>
          <p className="text-small text-amber-700">
            {s.pending.count} payments · {money(s.settledMonth.youGet)} reached this month
          </p>
        </Card>
      </section>

      <Card padding="md" className="flex flex-wrap items-center gap-2">
        {FILTERS.map((f) => (
          <button
            key={f.key}
            type="button"
            aria-pressed={status === f.key}
            onClick={() => {
              setStatus(f.key)
              setPage(1)
            }}
            className={cn(
              'rounded-full border px-3 py-1.5 text-caption font-semibold',
              status === f.key ? 'border-slate-800 bg-slate-800 text-white' : 'border-border bg-surface text-text-secondary hover:bg-surface-muted',
            )}
          >
            {f.label}
          </button>
        ))}
        <span className="ml-auto flex flex-wrap items-center gap-2">
          <CalendarDays className="size-4 text-text-muted" aria-hidden />
          <Input type="date" className="h-9 w-40" value={from} aria-label="From date" onChange={(e) => { setFrom(e.target.value); setPage(1) }} />
          <span className="text-caption text-text-muted">to</span>
          <Input type="date" className="h-9 w-40" value={to} aria-label="To date" onChange={(e) => { setTo(e.target.value); setPage(1) }} />
          {(from || to) && (
            <button type="button" className="text-small text-text-muted underline" onClick={() => { setFrom(''); setTo(''); setPage(1) }}>
              All dates
            </button>
          )}
        </span>
      </Card>

      {d.rows.length === 0 ? (
        <Card padding="lg" className="text-center text-caption text-text-secondary">
          No online payments here yet. When customers pay with Listee Pay, each payment shows up here.
        </Card>
      ) : (
        <Card padding="none" className="overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-caption">
              <thead className="bg-surface-muted text-left text-small font-bold uppercase tracking-wide text-text-muted">
                <tr>
                  <th className="px-3 py-2">Time</th>
                  <th className="px-3 py-2">For</th>
                  <th className="px-3 py-2">Method</th>
                  <th className="px-3 py-2 text-right">Customer paid</th>
                  <th className="px-3 py-2 text-right">Payment aggregator fee</th>
                  <th className="px-3 py-2 text-right">You get</th>
                  <th className="px-3 py-2">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {d.rows.map((r) => {
                  const st = STATUS[r.status]
                  return (
                    <tr key={r.id}>
                      <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.time}</td>
                      <td className="px-3 py-2">
                        <p className="font-semibold text-foreground">{r.what}</p>
                        {r.customer && <p className="text-small text-text-muted">{r.customer}</p>}
                      </td>
                      <td className="px-3 py-2">{r.method ?? '—'}</td>
                      <td className="px-3 py-2 text-right tabular-nums">{money(r.paid)}</td>
                      <td className="px-3 py-2 text-right tabular-nums text-rose-700">{r.fee > 0 ? `− ${money(r.fee)}` : '—'}</td>
                      <td className="px-3 py-2 text-right font-bold tabular-nums text-emerald-700">
                        {money(r.youGet)}
                        {r.refunded > 0 && <span className="block text-small font-normal text-text-muted">refunded {money(r.refunded)}</span>}
                      </td>
                      <td className="px-3 py-2">
                        <span className={cn('inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2 py-0.5 text-small font-bold ring-1', st.cls)}>
                          <st.icon className="size-3" aria-hidden /> {r.payout?.label ?? st.label}
                        </span>
                        {r.payout?.stage !== 'in_bank' && r.payout && payoutDetail(r.payout) && (
                          <span className="mt-0.5 block text-small text-text-muted">{payoutDetail(r.payout)}</span>
                        )}
                        {r.status === 'settled' && (r.settledAt || r.settlementRef) && (
                          <span className="mt-0.5 block text-small text-text-muted">
                            {r.settledAt ? new Date(r.settledAt).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' }) : ''}
                            {r.settlementRef ? ` · UTR ${r.settlementRef}` : ''}
                          </span>
                        )}
                      </td>
                    </tr>
                  )
                })}
              </tbody>
              <tfoot className="bg-surface-muted font-bold">
                <tr>
                  <td className="px-3 py-2" colSpan={3}>
                    Total · {d.period.count} payments
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{money(d.period.paid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-700">− {money(d.period.fee)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-emerald-700">{money(d.period.youGet)}</td>
                  <td />
                </tr>
              </tfoot>
            </table>
          </div>
          {d.meta.lastPage > 1 && (
            <div className="flex items-center justify-between border-t border-border px-3 py-2 text-caption">
              <span className="text-text-muted">
                Page {page} of {d.meta.lastPage}
              </span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled={page <= 1} onClick={() => setPage(page - 1)}>
                  Previous
                </Button>
                <Button variant="outline" size="sm" disabled={page >= d.meta.lastPage} onClick={() => setPage(page + 1)}>
                  Next
                </Button>
              </div>
            </div>
          )}
        </Card>
      )}

      <p className="text-small text-text-muted">
        The payment aggregator fee{d.feePercent != null && ` (${d.feePercent}%)`} comes out of each online payment; the rest is yours. “Coming to bank” turns to “In your bank” once the money is sent to your
        account (with its UTR).
      </p>
    </div>
  )
}

/** The bank account the money goes to, or what is left to do before it can. */
function BankLine({ bank }: { bank: Bank }) {
  if (!bank.open) return null
  const text = bank.active
    ? `Your money goes to bank ••••${bank.bankLast4 ?? ''}`
    : bank.status === 'needs_clarification'
      ? 'Razorpay could not verify your bank details. Please correct them.'
      : bank.status === 'suspended'
        ? 'Razorpay stopped your payout account. Please contact Listee.'
        : bank.status && bank.status !== 'draft'
          ? 'Razorpay is verifying your bank account.'
          : 'Add your bank details to get online payments straight in your bank.'
  const calm = bank.active || bank.status === 'under_review' || bank.status === 'requested'
  return (
    <Card padding="sm" className={cn('flex flex-wrap items-center gap-2 text-caption', !calm && 'border-amber-200 bg-amber-50 text-amber-900')}>
      <Landmark className="size-4 shrink-0" aria-hidden />
      <span className="flex-1 font-semibold">{text}</span>
      <Link to={ROUTES.owner.payouts} className="font-bold text-primary underline">
        {bank.active ? 'Bank details' : bank.status === 'needs_clarification' ? 'Correct now' : calm ? 'See status' : 'Add bank details'}
      </Link>
    </Card>
  )
}

function BoxCard({ label, box }: { label: string; box: Box }) {
  return (
    <Card padding="sm">
      <p className="text-small font-semibold text-text-muted">{label}</p>
      <p className="text-title font-extrabold tabular-nums text-foreground">{money(box.paid)}</p>
      <p className="text-small text-text-secondary">
        {box.count} payments · you get <span className="font-bold text-emerald-700">{money(box.youGet)}</span>
      </p>
    </Card>
  )
}
