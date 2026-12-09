import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Banknote, ExternalLink, Landmark, Loader2, RefreshCw, ShieldCheck } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  BUSINESS_TYPES,
  INDIAN_STATES,
  PAYOUT_STATUS,
  SUBCATEGORIES,
  payoutService,
  type PayoutForm,
  type PayoutState,
} from '@/features/payouts/payoutService'

const inr = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * Bank & payouts — the shop's bank account for Razorpay Route. Customers'
 * online payments then go straight to it; Listee never holds the shop's money.
 */
export function OwnerPayoutsPage() {
  usePageTitle('Bank & payouts')
  const qc = useQueryClient()
  const q = useQuery({ queryKey: ['payout-account'], queryFn: payoutService.state })
  const [errors, setErrors] = useState<Record<string, string[]>>({})
  const [form, setForm] = useState<PayoutForm>({
    businessType: 'proprietorship',
    subcategory: 'restaurant',
    state: 'Uttar Pradesh',
    accountNumber: '',
    accountNumber_confirmation: '',
    ifsc: '',
    beneficiaryName: '',
  })
  const [editingBank, setEditingBank] = useState(false)

  // First visit: fill in what Listee already knows about the shop.
  useEffect(() => {
    const s = q.data?.suggested
    if (s) setForm((f) => ({ ...f, ...s, beneficiaryName: f.beneficiaryName || s.legalName }))
  }, [q.data?.suggested])

  const set = (data: PayoutState) => qc.setQueryData(['payout-account'], data)
  const save = useMutation({
    mutationFn: () => payoutService.save(form),
    onSuccess: (data) => {
      set(data)
      setErrors({})
      setEditingBank(false)
      setForm((f) => ({ ...f, accountNumber: '', accountNumber_confirmation: '' }))
      toast.success(data.account?.active ? 'Bank account saved.' : 'Sent to Razorpay — they usually check it within a day or two.')
    },
    onError: (e) => {
      if (e instanceof ApiError) {
        setErrors(e.errors ?? {})
        toast.error(e.errors?.account?.[0] ?? e.message)
      } else toast.error('Could not save. Please try again.')
    },
  })
  const refresh = useMutation({ mutationFn: payoutService.refresh, onSuccess: (d) => { set(d); toast.success('Status updated.') }, onError: () => toast.error('Could not reach Razorpay. Try again.') })

  if (q.isError) {
    return <p className="mx-auto max-w-2xl rounded-2xl bg-rose-50 p-4 text-rose-800">{q.error instanceof ApiError ? q.error.message : 'Could not load. Please try again.'}</p>
  }
  if (q.isLoading || !q.data) {
    return <div className="grid min-h-[50dvh] place-items-center"><Loader2 className="size-8 animate-spin text-primary" /></div>
  }
  const d = q.data
  const acc = d.account
  const created = !!acc?.created
  const showForm = d.routeOn && (!created || editingBank)
  const field = (k: keyof PayoutForm) => ({
    value: (form[k] as string | undefined) ?? '',
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [k]: e.target.value })),
  })
  const err = (k: string) => errors[k]?.[0]

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <header>
        <h1 className="flex items-center gap-2 text-title font-bold"><Landmark className="size-6 text-primary" /> Bank & payouts</h1>
        <p className="text-caption text-text-secondary">Customers’ online payments go straight to your bank account — Listee never holds your money.</p>
      </header>

      {!d.routeOn && (
        <section className="rounded-2xl bg-sky-50 p-4 text-sky-950 ring-1 ring-sky-200">
          <p className="font-bold">Coming soon</p>
          <p className="text-caption">Direct bank payouts are being switched on. Until then online payments reach you as before. Cash and your own UPI QR are always free.</p>
        </section>
      )}

      {acc && (
        <section className="space-y-3 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
          <div className="flex items-start gap-3">
            <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Banknote className="size-5" /></span>
            <div className="min-w-0 flex-1">
              <p className="font-bold">{acc.legalName}</p>
              <p className="text-caption text-text-secondary">
                {acc.bankLast4 ? `Bank ••••${acc.bankLast4} · ${acc.ifsc}` : 'No bank account yet'}
                {acc.beneficiaryName ? ` · ${acc.beneficiaryName}` : ''}
              </p>
            </div>
            <span className={cn('rounded-full px-2.5 py-1 text-[11px] font-bold', PAYOUT_STATUS[acc.status].tone)}>{PAYOUT_STATUS[acc.status].label}</span>
          </div>
          <p className="text-caption text-text-secondary">{PAYOUT_STATUS[acc.status].hint}</p>
          {acc.error && <p className="rounded-xl bg-rose-50 p-3 text-caption text-rose-800">{acc.error}</p>}
          {acc.requirements.length > 0 && (
            <ul className="space-y-1.5 rounded-xl bg-amber-50 p-3 text-caption text-amber-950">
              {acc.requirements.map((r, i) => (
                <li key={i} className="flex items-center justify-between gap-2">
                  <span>{r.description ?? `${(r.field ?? 'detail').replace(/[._]/g, ' ')} — ${(r.reason ?? 'needed').replace(/_/g, ' ')}`}</span>
                  {r.url && (
                    <a href={r.url} target="_blank" rel="noreferrer" className="inline-flex shrink-0 items-center gap-1 font-bold text-amber-900 underline">
                      Fix <ExternalLink className="size-3.5" />
                    </a>
                  )}
                </li>
              ))}
            </ul>
          )}
          <div className="flex flex-wrap gap-2">
            {created && (
              <Button variant="outline" size="sm" disabled={refresh.isPending} onClick={() => refresh.mutate()}>
                <RefreshCw className={cn('mr-1.5 size-4', refresh.isPending && 'animate-spin')} /> Check status
              </Button>
            )}
            {created && d.routeOn && !editingBank && (
              <Button variant="outline" size="sm" onClick={() => setEditingBank(true)}>Change bank account</Button>
            )}
          </div>
        </section>
      )}

      {(d.paidOut.total > 0 || d.paidOut.onHold > 0 || d.paidOut.waiting > 0) && (
        <section className="grid grid-cols-3 gap-2">
          {[
            ['Sent to your bank', d.paidOut.total, 'text-emerald-700'],
            ['On hold (cakes)', d.paidOut.onHold, 'text-amber-700'],
            ['Waiting', d.paidOut.waiting, 'text-text-secondary'],
          ].map(([label, v, tone]) => (
            <div key={label as string} className="rounded-2xl bg-surface p-3 text-center shadow-sm ring-1 ring-border">
              <p className={cn('text-lg font-extrabold', tone as string)}>{inr(v as number)}</p>
              <p className="text-[11px] text-text-secondary">{label}</p>
            </div>
          ))}
        </section>
      )}

      {d.routeOn && (
        <section className="rounded-2xl bg-surface-muted p-4 text-caption">
          <p className="flex items-center gap-1.5 font-bold"><ShieldCheck className="size-4 text-emerald-600" /> How it works</p>
          <ul className="mt-1.5 list-disc space-y-1 pl-5 text-text-secondary">
            <li>A customer pays online → Razorpay sends your share to this bank account (usually in 2–3 working days).</li>
            <li>Listee keeps {d.keepPercent}% of each online payment — Razorpay’s charges are inside it.</li>
            {d.holdCakes && <li>Cake money is held until you hand the cake over, then it goes to you. If you cancel, the customer gets it back.</li>}
            <li>Cash and your own UPI QR at the counter stay free.</li>
          </ul>
        </section>
      )}

      {showForm && (
        <form
          className="space-y-4 rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border"
          onSubmit={(e) => {
            e.preventDefault()
            save.mutate()
          }}
        >
          {!created && (
            <>
              <h2 className="font-heading text-lg font-bold">Your business</h2>
              <Field label="Business name (as on PAN / bank)" error={err('legalName')}><input {...field('legalName')} className={input} /></Field>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Business type" error={err('businessType')}>
                  <select {...field('businessType')} className={input}>{BUSINESS_TYPES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
                </Field>
                <Field label="Kind of shop" error={err('subcategory')}>
                  <select {...field('subcategory')} className={input}>{SUBCATEGORIES.map((t) => <option key={t.value} value={t.value}>{t.label}</option>)}</select>
                </Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="Owner name" error={err('contactName')}><input {...field('contactName')} className={input} /></Field>
                <Field label="Mobile" error={err('phone')}><input {...field('phone')} inputMode="tel" className={input} /></Field>
              </div>
              <Field label="Email" error={err('email')}><input {...field('email')} type="email" className={input} /></Field>
              <Field label="Shop address" error={err('street')}><input {...field('street')} className={input} /></Field>
              <div className="grid gap-3 sm:grid-cols-3">
                <Field label="City" error={err('city')}><input {...field('city')} className={input} /></Field>
                <Field label="State" error={err('state')}>
                  <select {...field('state')} className={input}>{INDIAN_STATES.map((s) => <option key={s}>{s}</option>)}</select>
                </Field>
                <Field label="PIN code" error={err('postalCode')}><input {...field('postalCode')} inputMode="numeric" maxLength={6} className={input} /></Field>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <Field label="PAN (optional, helps approval)" error={err('pan')}><input {...field('pan')} maxLength={10} className={cn(input, 'uppercase')} /></Field>
                <Field label="GSTIN (optional)" error={err('gst')}><input {...field('gst')} maxLength={15} className={cn(input, 'uppercase')} /></Field>
              </div>
            </>
          )}

          <h2 className="font-heading text-lg font-bold">Bank account</h2>
          <Field label="Account holder name" error={err('beneficiaryName')}><input {...field('beneficiaryName')} className={input} /></Field>
          <div className="grid gap-3 sm:grid-cols-2">
            <Field label="Account number" error={err('accountNumber')}><input {...field('accountNumber')} inputMode="numeric" autoComplete="off" className={input} /></Field>
            <Field label="Account number again"><input {...field('accountNumber_confirmation')} inputMode="numeric" autoComplete="off" className={input} /></Field>
          </div>
          <Field label="IFSC code" error={err('ifsc')}><input {...field('ifsc')} maxLength={11} className={cn(input, 'uppercase')} placeholder="SBIN0001234" /></Field>
          <p className="text-[11px] text-text-secondary">Your details go to Razorpay (RBI-licensed) to set up payouts. Listee keeps only the last 4 digits.</p>
          <div className="flex gap-2">
            <Button type="submit" className="flex-1" disabled={save.isPending}>
              {save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />} {created ? 'Save bank account' : 'Send to Razorpay'}
            </Button>
            {editingBank && <Button type="button" variant="outline" onClick={() => setEditingBank(false)}>Cancel</Button>}
          </div>
        </form>
      )}
    </div>
  )
}

const input = 'h-11 w-full rounded-xl border border-border bg-white px-3 outline-none focus:border-primary'

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block space-y-1">
      <span className="text-caption font-semibold">{label}</span>
      {children}
      {error && <span className="block text-[12px] text-rose-700">{error}</span>}
    </label>
  )
}
