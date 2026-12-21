/**
 * Next-visit offer on WhatsApp. After every paid POS bill with the
 * customer's mobile, the shop's WhatsApp sends the paid bill with a one-time
 * code for the next visit (valid for the days the shop chose). The shop sets
 * the offer and switches it on or off; each message takes one utility credit
 * (or the ₹ price from the balance). The report shows how far each message
 * got and who came back with the code.
 */
import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCheck, Gift, RefreshCw, Repeat, Send, Wallet, XCircle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { ErrorState } from '@/components/feedback/ErrorState'
import { SkeletonList } from '@/components/feedback/skeletons'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { errorText } from '../payMessage'
import { rupees, WALLET_KEY } from '../whatsappWallet'

interface Offer {
  active: boolean
  type: 'percent' | 'flat'
  value: number
  maxOff: number | null
  minBill: number | null
  minOrder: number | null
  validDays: number
  label: string
  saved: boolean
  /** One of the shop's own coupons this offer sends (its terms). */
  coupon: { id: string; code: string; title: string | null; label: string; expiresAt: string | null; live: boolean } | null
}

interface ShopCoupon {
  id: string
  code: string
  title: string | null
  label: string
  expiresAt: string | null
}

interface Screen {
  offer: Offer
  coupons: ShopCoupon[]
  ready: boolean
  whatsappOn: boolean
  shopPays: boolean
  credits: number
  balance: number
  price: number
  messagesLeft: number | null
  blockedReason: string | null
  preview: string
  totals: { days: number; sent: number; delivered: number; read: number; failed: number; cameBack: number }
  messages: {
    id: string
    phone: string
    name: string | null
    orderToken: string | null
    status: string
    error: string | null
    code: string | null
    validTill: string | null
    used: boolean
    paidWith: string | null
    at: string | null
  }[]
  page: { current: number; last: number; total: number }
}

const KEY = ['owner', 'whatsapp-next-visit'] as const

const STATUS: Record<string, { label: string; tone: string }> = {
  queued: { label: 'Waiting', tone: 'bg-surface-muted text-text-secondary' },
  sent: { label: 'Sent', tone: 'bg-sky-100 text-sky-800' },
  delivered: { label: 'Delivered', tone: 'bg-emerald-100 text-emerald-800' },
  read: { label: 'Read', tone: 'bg-emerald-600 text-white' },
  failed: { label: 'Not sent', tone: 'bg-rose-100 text-rose-700' },
}

const FILTERS = [
  { key: '', label: 'All' },
  { key: 'sent', label: 'Sent' },
  { key: 'delivered', label: 'Delivered' },
  { key: 'read', label: 'Read' },
  { key: 'failed', label: 'Not sent' },
] as const

const DAYS = [
  { key: 1, label: 'Today' },
  { key: 7, label: '7 days' },
  { key: 30, label: '30 days' },
  { key: 90, label: '90 days' },
] as const

const when = (iso: string | null) =>
  iso ? new Date(iso).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' }) : ''
const day = (iso: string | null) => (iso ? new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' }) : '')
const field = 'h-11 w-full rounded-lg border border-border bg-surface px-3 text-body text-foreground outline-none focus:border-primary'
const select = 'h-10 rounded-lg border border-border bg-surface px-2 text-caption font-semibold text-foreground'

type Form = { type: 'percent' | 'flat'; value: string; maxOff: string; minBill: string; minOrder: string; validDays: string; couponId: string }

function toForm(o: Offer): Form {
  const s = (n: number | null) => (n === null ? '' : String(n))
  return { type: o.type, value: String(o.value), maxOff: s(o.maxOff), minBill: s(o.minBill), minOrder: s(o.minOrder), validDays: String(o.validDays), couponId: o.coupon?.id ?? '' }
}

function offerLabel(f: Form): string {
  const v = Number(f.value) || 0
  if (f.type === 'flat') return `₹${v} off`
  return Number(f.maxOff) > 0 ? `${v}% off up to ₹${Number(f.maxOff)}` : `${v}% off`
}

export function WhatsAppNextVisitPanel({ onRecharge }: { onRecharge: () => void }) {
  const qc = useQueryClient()
  const [days, setDays] = useState<number>(30)
  const [status, setStatus] = useState<string>('')
  const [page, setPage] = useState(1)
  const { data, isLoading, isError, refetch, isFetching } = useQuery({
    queryKey: [...KEY, days, status, page],
    queryFn: () => apiClient.get<Screen>(`business/whatsapp/next-visit?days=${days}&page=${page}${status ? `&status=${status}` : ''}`),
    placeholderData: (prev) => prev,
  })
  const [form, setForm] = useState<Form | null>(null)
  useEffect(() => {
    if (data && form === null) setForm(toForm(data.offer))
  }, [data, form])

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiClient.put<Screen>('business/whatsapp/next-visit', body),
    onSuccess: (next) => {
      setForm(toForm(next.offer))
      void qc.invalidateQueries({ queryKey: KEY })
      void qc.invalidateQueries({ queryKey: WALLET_KEY })
    },
  })

  if (isLoading || (!data && !isError)) return <SkeletonList rows={4} />
  if (isError || !data || !form) return <ErrorState onRetry={() => void refetch()} />

  const offer = data.offer
  const num = (v: string) => (v.trim() === '' ? null : Number(v))

  function body(active: boolean) {
    return {
      active,
      type: form!.type,
      value: Number(form!.value),
      maxOff: form!.type === 'percent' ? num(form!.maxOff) : null,
      minBill: num(form!.minBill),
      minOrder: num(form!.minOrder),
      validDays: Number(form!.validDays),
      couponId: form!.couponId || null,
    }
  }

  function submit(active: boolean) {
    if (!form!.couponId && !(Number(form!.value) > 0)) return toast.error('Enter the offer amount.')
    if (!(Number(form!.validDays) >= 1)) return toast.error('Enter how many days the code stays valid.')
    save
      .mutateAsync(body(active))
      .then(() => toast.success(active ? 'Next-visit offer is ON' : offer.active && !active ? 'Next-visit offer is OFF' : 'Offer saved'))
      .catch((e) => toast.error(errorText(e)))
  }

  const set = (k: keyof Form) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm({ ...form, [k]: e.target.value })
  const t = data.totals
  const empty = data.messagesLeft !== null && data.messagesLeft < 1

  return (
    <div className="min-w-0 space-y-4">
      {/* Switch + credits */}
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center gap-4 bg-gradient-to-br from-[#128C7E] to-[#25D366] p-5 text-white">
          <span className="grid size-12 shrink-0 place-items-center rounded-2xl bg-white/15">
            <Repeat className="size-6" aria-hidden />
          </span>
          <div className="min-w-0 flex-1">
            <p className="text-body font-bold">Next-visit offer on WhatsApp</p>
            <p className="text-caption text-white/90">
              After every paid POS bill with a mobile, the customer gets the bill + <b>{offer.label}</b> code for the next visit.
            </p>
          </div>
          <label className="flex items-center gap-2 rounded-full bg-white/15 px-3 py-2 text-caption font-bold">
            {offer.active ? 'ON' : 'OFF'}
            <Switch
              checked={offer.active}
              disabled={save.isPending}
              onCheckedChange={(v) => submit(v)}
              aria-label="Send the next-visit offer on WhatsApp"
              className="data-[state=checked]:bg-white data-[state=unchecked]:bg-white/40 [&>span]:data-[state=checked]:bg-[#128C7E]"
            />
          </label>
        </div>
        <div className="grid gap-px bg-border sm:grid-cols-3">
          <div className="bg-surface px-4 py-3">
            <p className="text-small text-text-muted">Utility credits</p>
            <p className="text-title font-extrabold text-foreground">{data.credits.toLocaleString('en-IN')}</p>
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="text-small text-text-muted">WhatsApp balance</p>
            <p className="text-title font-extrabold text-foreground">{rupees(data.balance)}</p>
          </div>
          <div className="bg-surface px-4 py-3">
            <p className="text-small text-text-muted">Customers you can still send to</p>
            <p className={cn('text-title font-extrabold', empty ? 'text-destructive' : 'text-success')}>
              {data.messagesLeft === null ? 'No limit' : data.messagesLeft.toLocaleString('en-IN')}
            </p>
          </div>
        </div>
        {data.shopPays && (
          <p className="border-t border-border px-4 py-2 text-small text-text-muted">
            1 credit a message. With no credits, {rupees(data.price)} is taken from the balance. Nothing left = the message does not go.
          </p>
        )}
        {empty && (
          <div className="flex flex-wrap items-center gap-2 border-t border-border bg-warning-soft px-4 py-2.5 text-caption text-foreground">
            <AlertTriangle className="size-4 shrink-0 text-warning" aria-hidden />
            <span className="min-w-0 flex-1">{data.blockedReason ?? 'No credits left. Messages will not go until you recharge.'}</span>
            <Button size="sm" leftIcon={<Wallet className="size-4" />} onClick={onRecharge}>
              Recharge
            </Button>
          </div>
        )}
        {!data.ready && (
          <p className="border-t border-border bg-surface-muted px-4 py-2.5 text-caption text-text-secondary">
            {data.whatsappOn
              ? 'The next-visit message is waiting for WhatsApp approval. Set your offer now; it starts by itself once approved.'
              : 'WhatsApp is being switched on by Listee. Set your offer now; it starts once WhatsApp is on.'}
          </p>
        )}
      </Card>

      {/* Offer form + preview */}
      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.9fr)]">
        <Card padding="md" className="min-w-0 space-y-3">
          <h2 className="flex items-center gap-2 text-body font-semibold text-foreground">
            <Gift className="size-5 text-secondary" aria-hidden /> Your offer
          </h2>
          {/* Make the offer here, or send one of the coupons made in Rewards & coupons. */}
          <div role="radiogroup" aria-label="Offer from" className="grid grid-cols-2 gap-2">
            {[
              { id: false, title: 'Make an offer here', body: '% or ₹ off, set below' },
              { id: true, title: 'Send my coupon', body: 'One made in Rewards & coupons' },
            ].map((o) => {
              const on = Boolean(form.couponId) === o.id
              return (
                <button
                  key={String(o.id)}
                  type="button"
                  role="radio"
                  aria-checked={on}
                  onClick={() => setForm({ ...form, couponId: o.id ? (form.couponId || data.coupons[0]?.id || '') : '' })}
                  disabled={o.id && data.coupons.length === 0}
                  className={cn(
                    'rounded-xl border-2 p-2.5 text-left transition disabled:opacity-50',
                    on ? 'border-primary bg-primary/5' : 'border-border hover:border-primary/50',
                  )}
                >
                  <span className="block text-caption font-bold text-foreground">{o.title}</span>
                  <span className="block text-small text-text-muted">{o.body}</span>
                </button>
              )
            })}
          </div>
          {data.coupons.length === 0 && (
            <p className="text-small text-text-muted">No coupon yet — make one in Rewards &amp; coupons to send it here.</p>
          )}
          {form.couponId ? (
            <div className="space-y-3">
              <label className="block space-y-1">
                <span className="text-small font-semibold text-text-secondary">Coupon</span>
                <select className={field} value={form.couponId} onChange={set('couponId')}>
                  {data.coupons.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.code} · {c.label}
                      {c.expiresAt ? ` · till ${day(c.expiresAt)}` : ''}
                    </option>
                  ))}
                </select>
              </label>
              {offer.coupon && !offer.coupon.live && (
                <p className="rounded-lg bg-warning-soft px-3 py-2 text-small text-foreground">
                  {offer.coupon.code} is off or over. Until you pick another, your own offer goes instead.
                </p>
              )}
              <div className="grid grid-cols-2 gap-3">
                <label className="space-y-1">
                  <span className="text-small font-semibold text-text-secondary">Valid for (days)</span>
                  <input className={field} inputMode="numeric" value={form.validDays} onChange={set('validDays')} placeholder="15" />
                </label>
                <label className="space-y-1">
                  <span className="text-small font-semibold text-text-secondary">Only on bills above ₹ (optional)</span>
                  <input className={field} inputMode="decimal" value={form.minOrder} onChange={set('minOrder')} placeholder="Every bill" />
                </label>
              </div>
              <p className="text-small text-text-muted">
                Each customer gets their own one-time code with this coupon&apos;s offer and minimum bill — so it can&apos;t be passed around, and you see who came back.
                It ends on the coupon&apos;s end date if that comes first.
              </p>
            </div>
          ) : (
          <>
          <div className="grid grid-cols-2 gap-3">
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">Offer type</span>
              <select className={field} value={form.type} onChange={set('type')}>
                <option value="percent">% off</option>
                <option value="flat">₹ off</option>
              </select>
            </label>
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">{form.type === 'percent' ? 'Percent' : 'Amount (₹)'}</span>
              <input className={field} inputMode="decimal" value={form.value} onChange={set('value')} placeholder={form.type === 'percent' ? '10' : '50'} />
            </label>
            {form.type === 'percent' && (
              <label className="space-y-1">
                <span className="text-small font-semibold text-text-secondary">Up to ₹ (optional)</span>
                <input className={field} inputMode="decimal" value={form.maxOff} onChange={set('maxOff')} placeholder="No limit" />
              </label>
            )}
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">Valid for (days)</span>
              <input className={field} inputMode="numeric" value={form.validDays} onChange={set('validDays')} placeholder="15" />
            </label>
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">Min. next bill to use ₹ (optional)</span>
              <input className={field} inputMode="decimal" value={form.minBill} onChange={set('minBill')} placeholder="Any bill" />
            </label>
            <label className="space-y-1">
              <span className="text-small font-semibold text-text-secondary">Only on bills above ₹ (optional)</span>
              <input className={field} inputMode="decimal" value={form.minOrder} onChange={set('minOrder')} placeholder="Every bill" />
            </label>
          </div>
          <p className="text-small text-text-muted">
            Customer gets <b className="text-foreground">{offerLabel(form)}</b>, one time, valid {Number(form.validDays) || 0} days from the bill. They show the code at the
            counter; type it in POS → coupon.
          </p>
          </>
          )}
          <div className="flex flex-wrap gap-2">
            <Button size="sm" variant="outline" isLoading={save.isPending} onClick={() => submit(offer.active)}>
              Save offer
            </Button>
            {!offer.active && (
              <Button size="sm" leftIcon={<Send className="size-4" />} disabled={save.isPending} onClick={() => submit(true)}>
                Save and turn ON
              </Button>
            )}
          </div>
        </Card>

        <Card padding="md" className="min-w-0 space-y-2">
          <h2 className="text-body font-semibold text-foreground">What the customer gets</h2>
          <div className="rounded-2xl bg-[#E7FFDB] p-3 text-caption leading-relaxed text-[#111B21] shadow-sm">
            <p className="whitespace-pre-line break-words">{data.preview.replace(/\*/g, '')}</p>
            <p className="mt-2 border-t border-black/10 pt-2 text-center font-semibold text-[#027EB5]">View bill</p>
          </div>
          <p className="text-small text-text-muted">Sample values shown. The real bill number, amount and code go in each message.</p>
        </Card>
      </div>

      {/* Report */}
      <Card padding="none" className="min-w-0">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3">
          <h2 className="text-body font-semibold text-foreground">Report</h2>
          <div className="flex flex-wrap items-center gap-2">
            <select className={select} value={days} onChange={(e) => (setDays(Number(e.target.value)), setPage(1))} aria-label="Days">
              {DAYS.map((d) => (
                <option key={d.key} value={d.key}>
                  {d.label}
                </option>
              ))}
            </select>
            <select className={select} value={status} onChange={(e) => (setStatus(e.target.value), setPage(1))} aria-label="Status">
              {FILTERS.map((f) => (
                <option key={f.key} value={f.key}>
                  {f.label}
                </option>
              ))}
            </select>
            <button type="button" onClick={() => void refetch()} className="grid size-10 place-items-center rounded-lg border border-border text-text-secondary" aria-label="Refresh">
              <RefreshCw className={cn('size-4', isFetching && 'animate-spin')} aria-hidden />
            </button>
          </div>
        </div>
        <div className="grid grid-cols-2 gap-2 p-4 sm:grid-cols-5">
          <Stat label="Sent" value={t.sent} icon={<Send className="size-3.5 text-sky-600" aria-hidden />} />
          <Stat label="Delivered" value={t.delivered} icon={<CheckCheck className="size-3.5 text-text-muted" aria-hidden />} />
          <Stat label="Read" value={t.read} icon={<CheckCheck className="size-3.5 text-[#34B7F1]" aria-hidden />} />
          <Stat label="Not sent" value={t.failed} icon={<XCircle className="size-3.5 text-destructive" aria-hidden />} danger={t.failed > 0} />
          <Stat label="Came back" value={t.cameBack} icon={<Repeat className="size-3.5 text-success" aria-hidden />} good />
        </div>
        {data.messages.length === 0 ? (
          <p className="px-4 pb-6 text-center text-caption text-text-muted">No next-visit messages in this time.</p>
        ) : (
          <ul className="divide-y divide-border border-t border-border">
            {data.messages.map((m) => {
              const st = STATUS[m.status] ?? STATUS.queued
              return (
                <li key={m.id} className="flex flex-wrap items-start gap-x-3 gap-y-1 px-4 py-3">
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-caption font-semibold text-foreground">
                      {m.name ?? m.phone}
                      {m.name && <span className="font-normal text-text-muted"> · {m.phone}</span>}
                    </p>
                    <p className="text-small text-text-muted">
                      {m.orderToken && <>Bill {m.orderToken} · </>}
                      {when(m.at)}
                      {m.paidWith && <> · {m.paidWith}</>}
                    </p>
                    {m.code && (
                      <p className="text-small text-text-secondary">
                        Code <b className="font-mono text-foreground">{m.code}</b>
                        {m.validTill && <> · valid till {day(m.validTill)}</>}
                      </p>
                    )}
                    {m.error && <p className="text-small text-destructive">{m.error}</p>}
                  </div>
                  <div className="flex shrink-0 flex-col items-end gap-1">
                    <span className={cn('rounded-full px-2 py-0.5 text-[11px] font-bold', st.tone)}>{st.label}</span>
                    {m.used && <span className="rounded-full bg-success-soft px-2 py-0.5 text-[11px] font-bold text-success">Came back</span>}
                  </div>
                </li>
              )
            })}
          </ul>
        )}
        {data.page.last > 1 && (
          <div className="flex items-center justify-between border-t border-border px-4 py-2.5">
            <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage(page - 1)}>
              Previous
            </Button>
            <span className="text-small text-text-muted">
              Page {data.page.current} of {data.page.last}
            </span>
            <Button size="sm" variant="outline" disabled={page >= data.page.last} onClick={() => setPage(page + 1)}>
              Next
            </Button>
          </div>
        )}
      </Card>
    </div>
  )
}

function Stat({ label, value, icon, danger, good }: { label: string; value: number; icon: React.ReactNode; danger?: boolean; good?: boolean }) {
  return (
    <div className="rounded-xl bg-surface-muted px-3 py-2.5">
      <p className={cn('flex items-center gap-1 text-body font-bold', danger ? 'text-destructive' : good ? 'text-success' : 'text-foreground')}>
        {value.toLocaleString('en-IN')} {icon}
      </p>
      <p className="text-small text-text-secondary">{label}</p>
    </div>
  )
}
