import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Landmark, Loader2, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { usePageTitle } from '@/hooks/usePageTitle'
import { CostCells } from '@/features/payouts/CostCells'
import {
  PAYOUT_STATUS,
  payoutDetail,
  payoutService,
  type AdminPayouts,
  type CakePayFee,
} from '@/features/payouts/payoutService'

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const TRANSFER_TONE: Record<string, string> = {
  processed: 'bg-emerald-100 text-emerald-800',
  pending: 'bg-sky-100 text-sky-800',
  waiting: 'bg-amber-100 text-amber-900',
  failed: 'bg-rose-100 text-rose-800',
  reversed: 'bg-gray-100 text-gray-700',
  cancelled: 'bg-gray-100 text-gray-500',
  skipped: 'bg-gray-100 text-gray-500',
}
const PURPOSE: Record<string, string> = {
  customer_order: 'Order',
  table_booking: 'Table advance',
  cake_order: 'Cake advance',
  cake_balance: 'Cake balance',
}

/** Admin → Shop payouts (Razorpay Route): the switch, Listee's share, shops' accounts and transfers. */
export function AdminPayoutsPage() {
  usePageTitle('Shop payouts')
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['admin-payouts'], queryFn: payoutService.admin })
  const [keep, setKeep] = useState('')
  useEffect(() => {
    if (q.data) setKeep(String(q.data.settings.keepPercent))
  }, [q.data?.settings.keepPercent]) // eslint-disable-line react-hooks/exhaustive-deps

  const done = (msg: string) => (d: AdminPayouts) => {
    qc.setQueryData(['admin-payouts'], d)
    toast.success(msg)
  }
  const fail = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong.')
  const save = useMutation({
    mutationFn: payoutService.adminSettings,
    onSuccess: done('Saved.'),
    onError: fail,
  })
  const refresh = useMutation({
    mutationFn: payoutService.adminRefresh,
    onSuccess: done('Status updated.'),
    onError: fail,
  })
  const retry = useMutation({
    mutationFn: payoutService.adminRetry,
    onSuccess: done('Tried again.'),
    onError: fail,
  })
  const release = useMutation({
    mutationFn: payoutService.adminRelease,
    onSuccess: done('Released to the shop.'),
    onError: fail,
  })

  if (q.isLoading || !q.data) {
    return (
      <div className="grid min-h-[50dvh] place-items-center">
        <Loader2 className="size-8 animate-spin text-primary" />
      </div>
    )
  }
  const d = q.data

  return (
    <div className="space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-title font-bold">
          <Landmark className="size-6 text-primary" /> Shop payouts
        </h1>
        <p className="text-caption text-text-secondary">
          Razorpay Route: each shop’s share of an online payment goes straight to its own bank.
          Razorpay’s charges and Listee’s part come out of the payment aggregator fee.
        </p>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        {[
          ['In shops’ banks', inr(d.totals.inBank)],
          ['Sent to shops', inr(d.totals.sent)],
          ['On hold', inr(d.totals.onHold)],
          ['Waiting / failed', inr(d.totals.waiting)],
          ['Shops active', String(d.totals.activeShops)],
        ].map(([k, v]) => (
          <div key={k} className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
            <p className="text-caption text-text-secondary">{k}</p>
            <p className="text-xl font-extrabold">{v}</p>
          </div>
        ))}
      </section>

      <section className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
        <h2 className="font-bold">Where the payment aggregator fee went</h2>
        <p className="text-caption text-text-secondary">{inr(d.totals.kept)} taken on payments sent to shops.</p>
        <div className="mt-3 grid gap-3 sm:grid-cols-3">
          {[
            ['Razorpay transaction charge', d.totals.charges],
            ['Razorpay settlement charge', d.totals.settlementCharges],
            ['Left for Listee', d.totals.listee],
          ].map(([k, v]) => (
            <div key={k} className="rounded-xl bg-surface-muted p-3">
              <p className="text-caption text-text-secondary">{k}</p>
              <p className="text-lg font-extrabold">{inr(v as number)}</p>
            </div>
          ))}
        </div>
      </section>

      <section className="space-y-4 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-bold">1. Let shops add and verify their bank account</p>
            <p className="text-caption text-text-secondary">
              Opens the bank form in the shop’s panel and app. Payments keep working as they do now.
              Needs Route on Listee’s Razorpay account.
            </p>
          </div>
          <Switch
            checked={d.settings.collecting || d.settings.enabled}
            disabled={save.isPending || d.settings.enabled}
            onCheckedChange={(v) => save.mutate({ collecting: v })}
            aria-label="Let shops add their bank account"
          />
        </div>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="font-bold">2. Send shops their money directly</p>
            <p className="text-caption text-text-secondary">
              Turn on once your shops are verified below. While on, a shop takes online payments
              only if its bank account is active.
            </p>
            {!d.razorpayConfigured && (
              <p className="mt-1 text-caption font-semibold text-rose-700">
                Razorpay keys are not set (Admin → Settings).
              </p>
            )}
          </div>
          <Switch
            checked={d.settings.enabled}
            disabled={save.isPending}
            onCheckedChange={(v) => save.mutate({ enabled: v })}
            aria-label="Direct payouts"
          />
        </div>
        <div className="flex flex-wrap items-end gap-3">
          <label className="space-y-1">
            <span className="block text-caption font-semibold">
              Payment aggregator fee (% of each online payment)
            </span>
            <input
              value={keep}
              onChange={(e) => setKeep(e.target.value)}
              inputMode="decimal"
              className="h-11 w-28 rounded-xl border border-border bg-white px-3 text-center font-bold"
            />
          </label>
          <Button
            variant="outline"
            disabled={save.isPending || Number(keep) < 0 || Number(keep) > 20}
            onClick={() => save.mutate({ keepPercent: Number(keep) })}
          >
            Save
          </Button>
        </div>
        <CostSplit settings={d.settings} saving={save.isPending} onSave={(v) => save.mutate(v)} />
        <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
          <span>
            <span className="block font-semibold">Hold cake money until handover</span>
            <span className="text-caption text-text-secondary">
              The advance and balance reach the shop when it marks the cake handed over.
            </span>
          </span>
          <Switch
            checked={d.settings.holdCakes}
            disabled={save.isPending}
            onCheckedChange={(v) => save.mutate({ holdCakes: v })}
            aria-label="Hold cake money"
          />
        </label>
        <p className="rounded-xl bg-sky-50 p-3 text-caption text-sky-950">
          In Razorpay → Webhooks, add these events to the same webhook:{' '}
          <b>{d.webhookEvents.join(', ')}</b>.
        </p>
      </section>

      <CakeFeeCard
        fee={d.cakePay}
        saving={save.isPending}
        onSave={(cakePay) => save.mutate({ cakePay })}
      />

      <section className="rounded-2xl bg-surface shadow-sm ring-1 ring-border">
        <h2 className="border-b border-border p-4 font-bold">
          Shops’ bank accounts ({d.accounts.length})
        </h2>
        <div className="overflow-x-auto">
          <table className="w-full text-caption">
            <thead className="text-left text-text-secondary">
              <tr>
                <th className="p-3">Shop</th>
                <th className="p-3">Status</th>
                <th className="p-3">Bank</th>
                <th className="p-3">Needs</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {d.accounts.map((a) => (
                <tr key={a.business.id} className="border-t border-border align-top">
                  <td className="p-3">
                    <p className="font-semibold">{a.business.name}</p>
                    <p className="text-text-secondary">
                      {a.legalName} · {a.businessType}
                    </p>
                  </td>
                  <td className="p-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-bold',
                        PAYOUT_STATUS[a.status].tone,
                      )}
                    >
                      {PAYOUT_STATUS[a.status].label}
                    </span>
                  </td>
                  <td className="p-3">{a.bankLast4 ? `••••${a.bankLast4} · ${a.ifsc}` : '—'}</td>
                  <td className="p-3 text-text-secondary">
                    {a.error ??
                      (a.requirements
                        .map((r) => r.field)
                        .filter(Boolean)
                        .join(', ') ||
                        '—')}
                  </td>
                  <td className="p-3 text-right">
                    {a.created && (
                      <Button
                        size="sm"
                        variant="ghost"
                        disabled={refresh.isPending}
                        onClick={() => refresh.mutate(a.business.id)}
                        aria-label="Check status"
                      >
                        <RefreshCw className="size-4" />
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {d.accounts.length === 0 && (
                <tr>
                  <td colSpan={5} className="p-6 text-center text-text-secondary">
                    No shop has added a bank account yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>

      <section className="rounded-2xl bg-surface shadow-sm ring-1 ring-border">
        <h2 className="border-b border-border p-4 font-bold">Latest transfers</h2>
        <div className="overflow-x-auto">
          <table className="w-full text-caption">
            <thead className="text-left text-text-secondary">
              <tr>
                <th className="p-3">When</th>
                <th className="p-3">Shop</th>
                <th className="p-3">For</th>
                <th className="p-3 text-right">Paid</th>
                <th className="p-3 text-right">Shop gets</th>
                <th className="p-3 text-right">Transaction charge</th>
                <th className="p-3 text-right">Settlement charge</th>
                <th className="p-3 text-right">Listee</th>
                <th className="p-3">Status</th>
                <th className="p-3" />
              </tr>
            </thead>
            <tbody>
              {d.transfers.map((t) => (
                <tr key={t.id} className="border-t border-border align-top">
                  <td className="p-3 whitespace-nowrap">
                    {t.createdAt
                      ? new Date(t.createdAt).toLocaleString('en-IN', {
                          day: 'numeric',
                          month: 'short',
                          hour: 'numeric',
                          minute: '2-digit',
                        })
                      : '—'}
                  </td>
                  <td className="p-3">{t.business}</td>
                  <td className="p-3">{PURPOSE[t.purpose] ?? t.purpose}</td>
                  <td className="p-3 text-right">{inr(t.amount)}</td>
                  <td className="p-3 text-right font-semibold">
                    {t.shopShare !== null ? inr(t.shopShare) : '—'}
                  </td>
                  <CostCells costs={t.costs} className="p-3" />
                  <td className="p-3">
                    <span
                      className={cn(
                        'rounded-full px-2 py-0.5 font-bold',
                        TRANSFER_TONE[t.status] ?? 'bg-gray-100',
                      )}
                    >
                      {t.payout.stage === 'in_bank' ? 'in bank' : t.status}
                      {t.onHold ? ' · on hold' : ''}
                    </span>
                    {payoutDetail(t.payout) && <p className="mt-1 text-text-secondary">{payoutDetail(t.payout)}</p>}
                    {t.error && <p className="mt-1 max-w-56 text-rose-700">{t.error}</p>}
                  </td>
                  <td className="p-3 text-right whitespace-nowrap">
                    {['waiting', 'failed'].includes(t.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={retry.isPending}
                        onClick={() => retry.mutate(t.id)}
                      >
                        Retry
                      </Button>
                    )}
                    {t.onHold && ['pending', 'processed'].includes(t.status) && (
                      <Button
                        size="sm"
                        variant="outline"
                        disabled={release.isPending}
                        onClick={() => release.mutate(t.id)}
                      >
                        Release
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
              {d.transfers.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-text-secondary">
                    No transfers yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  )
}

/** Where the fee goes on a payment, by Razorpay's rates, and those rates. */
function CostSplit({
  settings: s,
  saving,
  onSave,
}: {
  settings: AdminPayouts['settings']
  saving: boolean
  onSave: (v: { gatewayRate: number; transferRate: number }) => void
}) {
  const [gateway, setGateway] = useState(String(s.gatewayRate))
  const [transfer, setTransfer] = useState(String(s.transferRate))
  const g = Number(gateway)
  const t = Number(transfer)
  const ok = gateway.trim() !== '' && transfer.trim() !== '' && g >= 0 && g <= 10 && t >= 0 && t <= 5
  const r2 = (n: number) => Math.round(n * 100) / 100
  const rows = [200, 500, 1000].map((paid) => {
    const shop = r2((paid * (100 - s.keepPercent)) / 100)
    const charge = r2(((paid * (g || 0)) / 100) * 1.18)
    const settle = r2(((shop * (t || 0)) / 100) * 1.18)
    return { paid, shop, charge, settle, listee: r2(paid - shop - charge - settle) }
  })

  return (
    <div className="space-y-3">
      <p className="text-caption text-text-secondary">
        The shop always gets {r2(100 - s.keepPercent)}%. Both Razorpay charges come out of the {s.keepPercent}%, and what is left is
        Listee’s. Shops see only the {s.keepPercent}% fee and their own amount.
      </p>
      <div className="overflow-x-auto rounded-xl bg-surface-muted">
        <table className="w-full min-w-[520px] text-caption">
          <thead className="text-text-secondary">
            <tr>
              {['Customer pays', 'Shop gets', 'Transaction charge', 'Settlement charge', 'Listee'].map((h) => (
                <th key={h} className="p-2 text-right font-semibold">
                  {h}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.map((r) => (
              <tr key={r.paid} className="border-t border-border">
                <td className="p-2 text-right">{inr(r.paid)}</td>
                <td className="p-2 text-right font-semibold">{inr(r.shop)}</td>
                <td className="p-2 text-right">{inr(r.charge)}</td>
                <td className="p-2 text-right">{inr(r.settle)}</td>
                <td className={cn('p-2 text-right font-bold', r.listee < 0 ? 'text-rose-700' : 'text-emerald-700')}>{inr(r.listee)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap items-end gap-3">
        {(
          [
            ['Razorpay transaction rate (%)', gateway, setGateway],
            ['Razorpay settlement rate (%)', transfer, setTransfer],
          ] as const
        ).map(([label, value, set]) => (
          <label key={label} className="space-y-1">
            <span className="block text-caption font-semibold">{label}</span>
            <input
              value={value}
              onChange={(e) => set(e.target.value)}
              inputMode="decimal"
              className="h-11 w-28 rounded-xl border border-border bg-white px-3 text-center font-bold"
            />
          </label>
        ))}
        <Button variant="outline" disabled={saving || !ok} onClick={() => onSave({ gatewayRate: g, transferRate: t })}>
          Save rates
        </Button>
      </div>
      <p className="text-caption text-text-secondary">
        Rates before 18% GST, from your Razorpay plan. They are used only until Razorpay reports the real charge on a payment (marked ≈).
      </p>
    </div>
  )
}

/** The Listee Pay fee on cake payments: who bears it and the percent. */
function CakeFeeCard({
  fee,
  saving,
  onSave,
}: {
  fee?: CakePayFee
  saving: boolean
  onSave: (v: CakePayFee) => void
}) {
  const [percent, setPercent] = useState(String(fee?.percent ?? 3))
  useEffect(() => {
    if (fee) {
      setPercent(String(fee.percent))
    }
  }, [fee?.percent]) // eslint-disable-line react-hooks/exhaustive-deps
  const payer = fee?.payer ?? 'shop'
  const p = Number(percent) || 0
  const t = Math.round(1000 * p) / 100
  const ok = p >= 0 && p <= 10

  return (
    <section className="space-y-4 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
      <div>
        <h2 className="font-heading text-lg font-bold">Listee Pay fee on cake payments</h2>
        <p className="text-caption text-text-secondary">
          On every cake advance or balance paid online. Shops and customers see it on the order.
        </p>
      </div>
      <div className="grid grid-cols-2 gap-2 sm:max-w-md">
        {(
          [
            ['shop', 'Shop pays it'],
            ['customer', 'Customer pays it'],
          ] as const
        ).map(([v, l]) => (
          <button
            key={v}
            type="button"
            disabled={saving}
            onClick={() => onSave({ payer: v, percent: p })}
            className={cn(
              'min-h-11 rounded-full text-caption font-semibold ring-1',
              payer === v ? 'bg-foreground text-background ring-foreground' : 'ring-border',
            )}
          >
            {l}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap items-end gap-3">
        <label className="space-y-1">
          <span className="block text-caption font-semibold">Fee (%)</span>
          <input
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            inputMode="decimal"
            className="h-11 w-24 rounded-xl border border-border bg-white px-3 text-center font-bold"
          />
        </label>
        <Button
          variant="outline"
          disabled={saving || !ok}
          onClick={() => onSave({ payer, percent: p })}
        >
          Save
        </Button>
      </div>
      <p className="rounded-xl bg-surface-muted p-3 text-caption">
        Example on a ₹1,000 payment: fee <b>{inr(t)}</b>, nothing added on top.{' '}
        {payer === 'customer' ? (
          <>
            The customer pays <b>{inr(1000 + t)}</b>, the shop gets {inr(1000)}.
          </>
        ) : (
          <>
            The customer pays {inr(1000)}, the shop gets <b>{inr(1000 - t)}</b>.
          </>
        )}
      </p>
    </section>
  )
}
