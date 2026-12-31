import { useState } from 'react'
import { keepPreviousData, useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { BadgeIndianRupee, CheckCircle2, Clock, RotateCcw, Undo2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/feedback/Spinner'
import { usePageTitle } from '@/hooks/usePageTitle'
import { CostCells } from '@/features/payouts/CostCells'
import type { PaymentCosts, Payout } from '@/features/payouts/payoutService'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

type Status = 'pending' | 'settled' | 'refunded' | 'all'

interface Row {
  id: string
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
  shop: string | null
  shopId: string | null
  /** Sent with Razorpay Route: Razorpay sets the status, not the admin. */
  auto?: boolean
  payout?: Payout
  costs?: PaymentCosts
}

interface Data {
  rows: Row[]
  byShop: { shopId: string; shop: string; count: number; amount: number }[]
  totals: { count: number; youGet: number; paid: number; fee: number; gateway: number; settlement: number; listee: number }
  meta: { page: number; lastPage: number; total: number }
}

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const TONE: Record<Row['status'], string> = {
  pending: 'bg-amber-100 text-amber-900',
  settled: 'bg-emerald-100 text-emerald-800',
  refunded: 'bg-gray-100 text-gray-600',
}

/**
 * Admin → Listee Pay settlements. Each shop's online money and whether it has
 * been sent to the shop's bank. Payments sent with Razorpay Route update on
 * their own; the rest are marked by hand (with the UTR).
 */
export function AdminListeePayPage() {
  usePageTitle('Listee Pay settlements')
  const qc = useQueryClient()
  const [status, setStatus] = useState<Status>('pending')
  const [shop, setShop] = useState('')
  const [page, setPage] = useState(1)
  const [picked, setPicked] = useState<Set<string>>(new Set())
  const [utr, setUtr] = useState('')

  const q = useQuery({
    queryKey: ['admin-listee-pay', status, shop, page],
    queryFn: () => {
      const u = new URLSearchParams({ status, page: String(page) })
      if (shop) u.set('shop', shop)
      return apiClient.get<Data>(`admin/listee-pay?${u.toString()}`)
    },
    placeholderData: keepPreviousData,
  })

  const settle = useMutation({
    mutationFn: (v: { ids: string[]; settled: boolean }) =>
      apiClient.post<{ changed: number }>('admin/listee-pay/settle', { ...v, reference: v.settled ? utr.trim() || undefined : undefined }),
    onSuccess: (res, v) => {
      toast.success(v.settled ? `${res.changed} marked as in the shop's bank` : `${res.changed} back to pending`)
      setPicked(new Set())
      setUtr('')
      void qc.invalidateQueries({ queryKey: ['admin-listee-pay'] })
    },
    onError: (e) => toast.error(e instanceof ApiError ? e.message : 'Could not save.'),
  })

  const d = q.data
  const pendingIds = (d?.rows ?? []).filter((r) => r.status === 'pending' && !r.auto).map((r) => r.id)
  const allOn = pendingIds.length > 0 && pendingIds.every((id) => picked.has(id))
  const pickedAmount = (d?.rows ?? []).filter((r) => picked.has(r.id)).reduce((s, r) => s + r.youGet, 0)

  return (
    <div className="space-y-4">
      <header>
        <h1 className="flex items-center gap-2 text-title font-bold">
          <BadgeIndianRupee className="size-6 text-primary" aria-hidden /> Listee Pay settlements
        </h1>
        <p className="text-caption text-text-secondary">
          Payments marked Automatic update on their own from Razorpay. For the others, tick what you have sent to the shop’s bank, add the UTR, and
          mark them settled. The shop sees “In your bank” on its Listee Pay page.
        </p>
      </header>

      {d && d.byShop.length > 0 && (
        <section className="space-y-2">
          <p className="text-caption font-bold text-text-secondary">To send, by shop</p>
          <div className="flex flex-wrap gap-2">
            {d.byShop.map((s) => (
              <button
                key={s.shopId}
                type="button"
                onClick={() => {
                  setShop(shop === s.shopId ? '' : s.shopId)
                  setPage(1)
                  setPicked(new Set())
                }}
                className={cn(
                  'rounded-2xl border px-3 py-2 text-left',
                  shop === s.shopId ? 'border-primary bg-primary/5' : 'border-border bg-surface hover:bg-surface-muted',
                )}
              >
                <span className="block text-caption font-bold">{s.shop}</span>
                <span className="block text-small text-text-secondary">
                  {inr(s.amount)} · {s.count} payments
                </span>
              </button>
            ))}
          </div>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-2">
        {(['pending', 'settled', 'refunded', 'all'] as Status[]).map((s) => (
          <button
            key={s}
            type="button"
            aria-pressed={status === s}
            onClick={() => {
              setStatus(s)
              setPage(1)
              setPicked(new Set())
            }}
            className={cn(
              'rounded-full border px-3 py-1.5 text-caption font-semibold capitalize',
              status === s ? 'border-slate-800 bg-slate-800 text-white' : 'border-border text-text-secondary',
            )}
          >
            {s === 'pending' ? 'To send' : s}
          </button>
        ))}
        {shop && (
          <button type="button" className="text-small text-text-muted underline" onClick={() => setShop('')}>
            All shops
          </button>
        )}
        {d && (
          <span className="ml-auto text-caption text-text-secondary">
            {d.totals.count} payments · shops get {inr(d.totals.youGet)}
          </span>
        )}
      </div>

      {d && d.totals.count > 0 && (
        <section className="grid grid-cols-2 gap-3 lg:grid-cols-4">
          {[
            ['Payment aggregator fee', d.totals.fee],
            ['Razorpay transaction charge', d.totals.gateway],
            ['Razorpay settlement charge', d.totals.settlement],
            ['Left for Listee', d.totals.listee],
          ].map(([k, v]) => (
            <div key={k} className="rounded-2xl border border-border bg-surface p-3">
              <p className="text-small text-text-secondary">{k}</p>
              <p className="text-lg font-extrabold tabular-nums">{inr(v as number)}</p>
            </div>
          ))}
        </section>
      )}

      {picked.size > 0 && (
        <div className="flex flex-wrap items-center gap-2 rounded-2xl bg-slate-900 p-3 text-white">
          <span className="text-caption font-bold">
            {picked.size} selected · {inr(pickedAmount)}
          </span>
          <Input
            value={utr}
            onChange={(e) => setUtr(e.target.value)}
            maxLength={80}
            placeholder="Bank UTR / reference (optional)"
            className="h-9 w-64 bg-white text-foreground"
          />
          <Button size="sm" isLoading={settle.isPending} leftIcon={<CheckCircle2 className="size-4" />} onClick={() => settle.mutate({ ids: [...picked], settled: true })}>
            Mark settled
          </Button>
          <button type="button" className="text-small text-white/70 underline" onClick={() => setPicked(new Set())}>
            Clear
          </button>
        </div>
      )}

      {!d ? (
        <div className="flex justify-center py-10">
          <Spinner size={28} label="Loading" />
        </div>
      ) : d.rows.length === 0 ? (
        <p className="rounded-2xl border border-border bg-surface p-6 text-center text-caption text-text-secondary">Nothing here.</p>
      ) : (
        <div className="overflow-x-auto rounded-2xl border border-border bg-surface">
          <table className="w-full min-w-[1200px] text-caption">
            <thead className="bg-surface-muted text-left text-small font-bold uppercase tracking-wide text-text-muted">
              <tr>
                <th className="w-10 px-3 py-2">
                  <input
                    type="checkbox"
                    className="size-4 accent-primary"
                    checked={allOn}
                    disabled={pendingIds.length === 0}
                    aria-label="Select all pending on this page"
                    onChange={() => setPicked(allOn ? new Set() : new Set(pendingIds))}
                  />
                </th>
                <th className="px-3 py-2">Time</th>
                <th className="px-3 py-2">Shop</th>
                <th className="px-3 py-2">For</th>
                <th className="px-3 py-2 text-right">Paid</th>
                <th className="px-3 py-2 text-right">Fee</th>
                <th className="px-3 py-2 text-right">Shop gets</th>
                <th className="px-3 py-2 text-right">Transaction charge</th>
                <th className="px-3 py-2 text-right">Settlement charge</th>
                <th className="px-3 py-2 text-right">Listee</th>
                <th className="px-3 py-2">Status</th>
                <th className="px-3 py-2" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {d.rows.map((r) => (
                <tr key={r.id} className={cn(picked.has(r.id) && 'bg-primary/5')}>
                  <td className="px-3 py-2">
                    {r.status === 'pending' && !r.auto && (
                      <input
                        type="checkbox"
                        className="size-4 accent-primary"
                        checked={picked.has(r.id)}
                        aria-label={`Select ${r.what}`}
                        onChange={() => {
                          const n = new Set(picked)
                          if (n.has(r.id)) n.delete(r.id)
                          else n.add(r.id)
                          setPicked(n)
                        }}
                      />
                    )}
                  </td>
                  <td className="whitespace-nowrap px-3 py-2 tabular-nums">{r.time}</td>
                  <td className="px-3 py-2 font-semibold">{r.shop}</td>
                  <td className="px-3 py-2">
                    {r.what}
                    <span className="block text-small text-text-muted">{[r.customer, r.method, r.paymentRef].filter(Boolean).join(' · ')}</span>
                  </td>
                  <td className="px-3 py-2 text-right tabular-nums">{inr(r.paid)}</td>
                  <td className="px-3 py-2 text-right tabular-nums text-rose-700">{inr(r.fee)}</td>
                  <td className="px-3 py-2 text-right font-bold tabular-nums">{inr(r.youGet)}</td>
                  <CostCells costs={r.costs} className="px-3 py-2" />
                  <td className="px-3 py-2">
                    <span className={cn('inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-small font-bold', TONE[r.status])}>
                      {r.status === 'pending' ? <Clock className="size-3" /> : r.status === 'settled' ? <CheckCircle2 className="size-3" /> : <RotateCcw className="size-3" />}
                      {r.auto && r.payout ? r.payout.label.replace('your bank', 'the shop’s bank') : r.status === 'pending' ? 'To send' : r.status === 'settled' ? 'Settled' : 'Refunded'}
                    </span>
                    {r.auto && <span className="block text-small text-text-muted">Automatic</span>}
                    {r.settlementRef && <span className="block text-small text-text-muted">UTR {r.settlementRef}</span>}
                  </td>
                  <td className="px-3 py-2 text-right">
                    {r.status === 'settled' && !r.auto && (
                      <button
                        type="button"
                        title="Mark as not sent yet"
                        disabled={settle.isPending}
                        onClick={() => settle.mutate({ ids: [r.id], settled: false })}
                        className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-small font-semibold text-text-secondary hover:bg-surface-muted"
                      >
                        <Undo2 className="size-3.5" /> Undo
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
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
        </div>
      )}
      <p className="text-small text-text-muted">
        Fee = transaction charge + settlement charge + Listee. ≈ means worked out from the rates until Razorpay reports the real charge.
      </p>
    </div>
  )
}
