import { useEffect, useState } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { Gift, IndianRupee, MessageCircle, Pencil, Plus, Trash2, TrendingUp, Wallet } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetTitle } from '@/components/ui/sheet'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { SkeletonList } from '@/components/feedback/skeletons'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

interface Pack {
  id: string
  name: string
  /** balance = ₹ added to the WhatsApp balance; utility = message credits. */
  kind: 'balance' | 'utility'
  credits: number | null
  perMessage: number | null
  price: number
  credit: number
  bonus: number
  tag: string | null
  billMessages: number | null
  offerMessages: number | null
  isActive: boolean
  position: number
}

interface ShopBilling {
  shopBilling: boolean
  prices: { utility: number; marketing: number }
  metaCost: { utility: number; marketing: number }
  margin: { utility: number; marketing: number }
  packs: Pack[]
  paymentsLive: boolean
  month: { recharged: number; recharges: number; messages: number; charged: number; metaCost: number; profit: number }
  shopsBalance: number
  shopsCredits?: number
  shopsWithBalance: number
}

interface ShopRow {
  id: string
  name: string
  slug: string
  city: string | null
  balance: number
  credits: number
  monthMessages: number
  monthSpent: number
  recharged: number
  lastRecharge: string | null
}

interface ShopDetail {
  id: string
  name: string
  balance: number
  credits: number
  month: { sent: number; delivered: number; read: number; failed: number; spent: number; creditsUsed?: number }
  entries: { amount: number; balanceAfter: number; kind: string; unit?: 'inr' | 'credit'; label: string; note: string | null; at: string | null }[]
}

const KEY = ['admin', 'whatsapp', 'shop-billing'] as const

const rs = (n: number) => `₹${Number.isInteger(n) ? n.toLocaleString('en-IN') : n.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`

function errText(e: unknown) {
  return e instanceof ApiError ? ((e.errors && Object.values(e.errors)[0]?.[0]) ?? e.message) : e instanceof Error ? e.message : 'Something went wrong.'
}

/**
 * Admin → WhatsApp → Shop prices & packs: what a shop pays per message (with
 * Meta's cost and Listee's margin beside it), the recharge packs on sale and
 * this month's WhatsApp earnings.
 */
export function ShopBillingTab() {
  const qc = useQueryClient()
  const { data, isLoading, isError, refetch } = useQuery({ queryKey: KEY, queryFn: () => apiClient.get<ShopBilling>('admin/whatsapp/shop-billing') })
  const [prices, setPrices] = useState({ utility: '', marketing: '' })
  const [editing, setEditing] = useState<Pack | 'new' | null>(null)
  const [removing, setRemoving] = useState<Pack | null>(null)

  useEffect(() => {
    if (data) setPrices({ utility: String(data.prices.utility), marketing: String(data.prices.marketing) })
  }, [data])

  const save = useMutation({
    mutationFn: (body: Record<string, unknown>) => apiClient.put<ShopBilling>('admin/whatsapp/shop-billing', body),
    onSuccess: (next) => {
      qc.setQueryData(KEY, next)
      toast.success('Saved')
    },
    onError: (e) => toast.error(errText(e)),
  })
  const remove = useMutation({
    mutationFn: (id: string) => apiClient.delete(`admin/whatsapp/packs/${id}`),
    onSuccess: () => {
      setRemoving(null)
      void qc.invalidateQueries({ queryKey: KEY })
      toast.success('Pack removed')
    },
    onError: (e) => toast.error(errText(e)),
  })

  if (isLoading) return <SkeletonList rows={4} />
  if (isError || !data) return <ErrorState onRetry={() => refetch()} />

  const u = Number(prices.utility)
  const m = Number(prices.marketing)
  const dirty = u !== data.prices.utility || m !== data.prices.marketing

  return (
    <div className="space-y-4">
      {/* Earnings */}
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        <Stat icon={<IndianRupee className="size-4" />} label="Recharges this month" value={rs(data.month.recharged)} hint={`${data.month.recharges} payments`} />
        <Stat icon={<MessageCircle className="size-4" />} label="Shops spent" value={rs(data.month.charged)} hint={`${data.month.messages.toLocaleString('en-IN')} messages`} />
        <Stat
          icon={<TrendingUp className="size-4" />}
          label="WhatsApp profit"
          value={rs(data.month.profit)}
          hint={`after ${rs(data.month.metaCost)} to Meta`}
          tone={data.month.profit < 0 ? 'danger' : 'success'}
        />
        <Stat icon={<Wallet className="size-4" />} label="Unspent shop balance" value={rs(data.shopsBalance)} hint={`${data.shopsWithBalance} shops · ${(data.shopsCredits ?? 0).toLocaleString('en-IN')} credits`} />
      </div>

      {/* Prices */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-body font-semibold text-foreground">What a shop pays per message</h2>
            <p className="text-caption text-text-secondary">GST included. Shops see these prices on their WhatsApp page and on every pack.</p>
          </div>
          <label className="flex items-center gap-2 text-caption font-semibold text-foreground">
            Shops pay from their balance
            <Switch checked={data.shopBilling} disabled={save.isPending} onCheckedChange={(v) => save.mutate({ shopBilling: v })} />
          </label>
        </div>
        {!data.shopBilling && (
          <p className="rounded-xl bg-warning-soft px-3 py-2 text-caption text-foreground">Off: Listee pays for every shop’s bills and offers from the Meta wallet. Shops are not charged.</p>
        )}
        <div className="grid gap-3 md:grid-cols-2">
          <PriceEditor
            icon={<MessageCircle className="size-5 text-[#25D366]" aria-hidden />}
            title="Bill / payment request (utility)"
            value={prices.utility}
            onChange={(v) => setPrices({ ...prices, utility: v })}
            cost={data.metaCost.utility}
          />
          <PriceEditor
            icon={<Gift className="size-5 text-secondary" aria-hidden />}
            title="Offer (marketing)"
            value={prices.marketing}
            onChange={(v) => setPrices({ ...prices, marketing: v })}
            cost={data.metaCost.marketing}
          />
        </div>
        <Button disabled={!dirty || !(u >= 0) || !(m >= 0)} isLoading={save.isPending} onClick={() => save.mutate({ shopPrices: { utility: u, marketing: m } })}>
          Save prices
        </Button>
      </Card>

      {/* Packs */}
      <Card padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="text-body font-semibold text-foreground">Recharge packs</h2>
            <p className="text-caption text-text-secondary">
              The shop pays the price (Listee’s Razorpay). <b>Utility credits</b> packs give message credits (e.g. ₹375 for 800 credits): one bill or next-visit
              message each. <b>Balance</b> packs give ₹ for any message, offers too.
            </p>
          </div>
          <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setEditing('new')}>
            Add pack
          </Button>
        </div>
        {!data.paymentsLive && <p className="rounded-xl bg-warning-soft px-3 py-2 text-caption text-foreground">Razorpay is not set up, so shops can’t pay yet.</p>}
        {data.packs.length === 0 ? (
          <p className="rounded-xl bg-surface-muted p-4 text-center text-caption text-text-secondary">No packs yet. Add one — e.g. ₹99 for ₹99, ₹249 for ₹260 (Popular), ₹499 for ₹530.</p>
        ) : (
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {data.packs.map((p) => (
              <div key={p.id} className={cn('relative space-y-2 rounded-2xl border p-4', p.isActive ? 'border-border' : 'border-dashed border-border opacity-60')}>
                <div className="flex items-start justify-between gap-2">
                  <div>
                    <p className="text-caption font-semibold text-text-secondary">
                      {p.name} {p.tag && <Badge tone="success" className="ml-1">{p.tag}</Badge>}
                      {!p.isActive && <Badge className="ml-1">Hidden</Badge>}
                    </p>
                    <p className="text-title font-extrabold text-foreground">
                      {rs(p.price)}{' '}
                      <span className="text-caption font-medium text-text-muted">
                        → {p.kind === 'utility' ? `${(p.credits ?? 0).toLocaleString('en-IN')} utility credits` : rs(p.credit)}
                      </span>
                    </p>
                  </div>
                  <div className="flex gap-1">
                    <Button size="sm" variant="ghost" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>
                      <Pencil className="size-4" />
                    </Button>
                    <Button size="sm" variant="ghost" className="text-destructive" aria-label={`Remove ${p.name}`} onClick={() => setRemoving(p)}>
                      <Trash2 className="size-4" />
                    </Button>
                  </div>
                </div>
                {p.kind === 'utility' ? (
                  <p className="text-small text-text-secondary">
                    {rs(p.perMessage ?? 0)} a message · bills and next-visit messages only
                  </p>
                ) : (
                  <p className="text-small text-text-secondary">
                    {p.bonus > 0 && <span className="font-semibold text-success">{rs(p.bonus)} extra · </span>}
                    ≈ {p.billMessages?.toLocaleString('en-IN') ?? '—'} bills or {p.offerMessages?.toLocaleString('en-IN') ?? '—'} offers
                  </p>
                )}
                <p className="text-small text-text-muted">
                  Your cost if all bills: {rs((p.billMessages ?? 0) * data.metaCost.utility)} · profit ≈ {rs(p.price - (p.billMessages ?? 0) * data.metaCost.utility)}
                </p>
              </div>
            ))}
          </div>
        )}
      </Card>

      {editing && <PackDialog pack={editing === 'new' ? null : editing} prices={data.prices} onClose={() => setEditing(null)} />}
      <ConfirmationDialog
        open={removing !== null}
        onOpenChange={(o) => !o && setRemoving(null)}
        title={`Remove ${removing?.name ?? 'pack'}?`}
        description="Shops can no longer buy it. Balances already bought stay."
        confirmLabel="Remove"
        isLoading={remove.isPending}
        onConfirm={() => removing && remove.mutate(removing.id)}
      />
    </div>
  )
}

function PriceEditor({ icon, title, value, onChange, cost }: { icon: React.ReactNode; title: string; value: string; onChange: (v: string) => void; cost: number }) {
  const price = Number(value)
  const margin = price - cost
  return (
    <div className="space-y-2 rounded-2xl border border-border p-3">
      <p className="flex items-center gap-2 text-caption font-semibold text-foreground">
        {icon} {title}
      </p>
      <div className="flex items-center gap-2">
        <span className="text-body font-bold text-text-secondary">₹</span>
        <Input className="w-28" inputMode="decimal" value={value} onChange={(e) => onChange(e.target.value.replace(/[^\d.]/g, ''))} aria-label={title} />
        <span className="text-small text-text-muted">a message</span>
      </div>
      <p className={cn('text-small', margin < 0 ? 'font-semibold text-destructive' : 'text-text-secondary')}>
        Meta costs you {rs(cost)} · {margin < 0 ? `loss ${rs(-margin)}` : `you keep ${rs(margin)}`} a message
        {cost > 0 && margin >= 0 && ` (${Math.round((margin / cost) * 100)}%)`}
      </p>
    </div>
  )
}

function PackDialog({ pack, prices, onClose }: { pack: Pack | null; prices: { utility: number; marketing: number }; onClose: () => void }) {
  const qc = useQueryClient()
  const [kind, setKind] = useState<'balance' | 'utility'>(pack?.kind ?? 'utility')
  const [name, setName] = useState(pack?.name ?? '')
  const [price, setPrice] = useState(pack ? String(pack.price) : '')
  const [credit, setCredit] = useState(pack ? String(pack.credit) : '')
  const [credits, setCredits] = useState(pack?.credits ? String(pack.credits) : '')
  const [tag, setTag] = useState(pack?.tag ?? '')
  const [active, setActive] = useState(pack?.isActive ?? true)

  const save = useMutation({
    mutationFn: () => {
      const body =
        kind === 'utility'
          ? { kind, name: name.trim(), price: Number(price), credits: Number(credits), tag: tag.trim() || null, isActive: active }
          : { kind, name: name.trim(), price: Number(price), credit: Number(credit || price), tag: tag.trim() || null, isActive: active }
      return pack ? apiClient.patch(`admin/whatsapp/packs/${pack.id}`, body) : apiClient.post('admin/whatsapp/packs', body)
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: KEY })
      toast.success(pack ? 'Pack saved' : 'Pack added')
      onClose()
    },
    onError: (e) => toast.error(errText(e)),
  })

  const c = Number(credit || price) || 0
  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{pack ? 'Edit pack' : 'New recharge pack'}</DialogTitle>
          <DialogDescription>The shop pays the price and gets utility credits or balance.</DialogDescription>
        </DialogHeader>
        <div className="space-y-3">
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="Pack type">
            {(
              [
                ['utility', 'Utility credits', 'Bills + next-visit'],
                ['balance', 'Balance (₹)', 'Any message'],
              ] as const
            ).map(([k, label, sub]) => (
              <button
                key={k}
                type="button"
                role="radio"
                aria-checked={kind === k}
                onClick={() => setKind(k)}
                className={cn('rounded-xl border p-2.5 text-left', kind === k ? 'border-primary bg-primary-soft' : 'border-border')}
              >
                <span className="block text-caption font-semibold text-foreground">{label}</span>
                <span className="block text-small text-text-muted">{sub}</span>
              </button>
            ))}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pk-name">Name</Label>
            <Input id="pk-name" value={name} maxLength={60} onChange={(e) => setName(e.target.value)} placeholder="Starter" />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="pk-price">Shop pays (₹)</Label>
              <Input id="pk-price" inputMode="decimal" value={price} onChange={(e) => setPrice(e.target.value.replace(/[^\d.]/g, ''))} placeholder="249" />
            </div>
            {kind === 'utility' ? (
              <div className="space-y-1.5">
                <Label htmlFor="pk-credits">Utility credits</Label>
                <Input id="pk-credits" inputMode="numeric" value={credits} onChange={(e) => setCredits(e.target.value.replace(/\D/g, ''))} placeholder="800" />
              </div>
            ) : (
              <div className="space-y-1.5">
                <Label htmlFor="pk-credit">Balance given (₹)</Label>
                <Input id="pk-credit" inputMode="decimal" value={credit} onChange={(e) => setCredit(e.target.value.replace(/[^\d.]/g, ''))} placeholder={price || '260'} />
              </div>
            )}
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="pk-tag">Tag (optional)</Label>
            <Input id="pk-tag" value={tag} maxLength={30} onChange={(e) => setTag(e.target.value)} placeholder="Popular" />
          </div>
          <label className="flex items-center justify-between gap-2 text-caption font-semibold">
            On sale
            <Switch checked={active} onCheckedChange={setActive} />
          </label>
          {kind === 'utility' && Number(credits) > 0 && Number(price) > 0 && (
            <p className="rounded-xl bg-surface-muted px-3 py-2 text-small text-text-secondary">
              Shop sees: {Number(credits).toLocaleString('en-IN')} bills / next-visit messages · {rs(Math.round((Number(price) / Number(credits)) * 1000) / 1000)} a message
            </p>
          )}
          {kind === 'balance' && c > 0 && (
            <p className="rounded-xl bg-surface-muted px-3 py-2 text-small text-text-secondary">
              Shop sees: ≈ {prices.utility > 0 ? Math.floor(c / prices.utility).toLocaleString('en-IN') : '—'} bills or{' '}
              {prices.marketing > 0 ? Math.floor(c / prices.marketing).toLocaleString('en-IN') : '—'} offers
            </p>
          )}
          <Button
            className="w-full"
            disabled={!name.trim() || !(Number(price) >= 1) || (kind === 'utility' && !(Number(credits) >= 1))}
            isLoading={save.isPending}
            onClick={() => save.mutate()}
          >
            {pack ? 'Save pack' : 'Add pack'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/** Admin → WhatsApp → Shop balances: every shop's balance, give or take back balance, history. */
export function ShopBalancesTab() {
  const [search, setSearch] = useState('')
  const [withBalance, setWithBalance] = useState(false)
  const [page, setPage] = useState(1)
  const [open, setOpen] = useState<ShopRow | null>(null)
  useEffect(() => setPage(1), [search, withBalance])

  const { data, isLoading, isFetching } = useQuery({
    queryKey: ['admin', 'whatsapp', 'shops', search, withBalance, page],
    queryFn: () => apiClient.getPage<ShopRow>('admin/whatsapp/shops', { query: { search: search || undefined, withBalance: withBalance ? 1 : undefined, page } }),
    placeholderData: (prev) => prev,
  })

  return (
    <Card padding="md" className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <Input className="h-9 w-56" value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search shop" aria-label="Search shop" />
        <label className="flex items-center gap-2 text-caption">
          <Switch checked={withBalance} onCheckedChange={setWithBalance} /> With balance only
        </label>
        {isFetching && <Spinner size={16} label="Loading" />}
        <span className="ml-auto text-small text-text-muted">{data?.meta.total ?? 0} shops</span>
      </div>
      {isLoading ? (
        <SkeletonList rows={5} />
      ) : !data || data.items.length === 0 ? (
        <p className="py-8 text-center text-caption text-text-muted">No shops.</p>
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[640px] text-left text-caption">
            <thead className="text-small text-text-muted">
              <tr className="border-b border-border">
                <th className="py-2 pr-3 font-medium">Shop</th>
                <th className="py-2 pr-3 text-right font-medium">Balance</th>
                <th className="py-2 pr-3 text-right font-medium">Credits</th>
                <th className="py-2 pr-3 text-right font-medium">This month</th>
                <th className="py-2 pr-3 text-right font-medium">Recharged</th>
                <th className="py-2 font-medium" />
              </tr>
            </thead>
            <tbody className="divide-y divide-border">
              {data.items.map((s) => (
                <tr key={s.id}>
                  <td className="py-2 pr-3">
                    <p className="font-semibold text-foreground">{s.name}</p>
                    <p className="text-small text-text-muted">{[s.city, s.slug].filter(Boolean).join(' · ')}</p>
                  </td>
                  <td className={cn('py-2 pr-3 text-right font-bold', s.balance > 0 ? 'text-success' : 'text-text-muted')}>{rs(s.balance)}</td>
                  <td className={cn('py-2 pr-3 text-right font-bold', s.credits > 0 ? 'text-success' : 'text-text-muted')}>{s.credits.toLocaleString('en-IN')}</td>
                  <td className="py-2 pr-3 text-right text-text-secondary">
                    {s.monthMessages} msgs · {rs(s.monthSpent)}
                  </td>
                  <td className="py-2 pr-3 text-right text-text-secondary">
                    {rs(s.recharged)}
                    {s.lastRecharge && <span className="block text-small text-text-muted">{new Date(s.lastRecharge).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}</span>}
                  </td>
                  <td className="py-2 text-right">
                    <Button size="sm" variant="outline" onClick={() => setOpen(s)}>
                      Open
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      {data && data.meta.lastPage > 1 && (
        <div className="flex items-center justify-end gap-2">
          <Button size="sm" variant="outline" disabled={page <= 1} onClick={() => setPage((p) => p - 1)}>
            Previous
          </Button>
          <span className="text-small text-text-muted">
            {page} / {data.meta.lastPage}
          </span>
          <Button size="sm" variant="outline" disabled={page >= data.meta.lastPage} onClick={() => setPage((p) => p + 1)}>
            Next
          </Button>
        </div>
      )}
      {open && <ShopSheet shop={open} onClose={() => setOpen(null)} />}
    </Card>
  )
}

function ShopSheet({ shop, onClose }: { shop: ShopRow; onClose: () => void }) {
  const qc = useQueryClient()
  const [amount, setAmount] = useState('')
  const [note, setNote] = useState('')
  const [take, setTake] = useState(false)
  const [unit, setUnit] = useState<'inr' | 'credit'>('credit')
  const { data, isLoading } = useQuery({
    queryKey: ['admin', 'whatsapp', 'shop', shop.id],
    queryFn: () => apiClient.get<ShopDetail>(`admin/whatsapp/shops/${shop.id}`),
  })
  const credit = useMutation({
    mutationFn: () =>
      apiClient.post<{ balance: number; credits: number }>(`admin/whatsapp/shops/${shop.id}/credit`, { unit, amount: (take ? -1 : 1) * Number(amount), note: note.trim() || null }),
    onSuccess: (r) => {
      toast.success(unit === 'credit' ? `Credits are now ${r.credits.toLocaleString('en-IN')}` : `Balance is now ${rs(r.balance)}`)
      setAmount('')
      setNote('')
      void qc.invalidateQueries({ queryKey: ['admin', 'whatsapp'] })
    },
    onError: (e) => toast.error(errText(e)),
  })

  return (
    <Sheet open onOpenChange={(o) => !o && onClose()}>
      <SheetContent side="right" className="flex w-full flex-col gap-0 overflow-y-auto p-0 sm:max-w-md">
        <div className="border-b border-border px-5 py-4 pr-12">
          <SheetTitle className="text-body font-bold">{shop.name}</SheetTitle>
          <p className="text-caption text-text-secondary">
            WhatsApp balance {rs(data?.balance ?? shop.balance)} · {(data?.credits ?? shop.credits).toLocaleString('en-IN')} utility credits
          </p>
        </div>
        <div className="space-y-5 px-5 py-5">
          <div className="space-y-2 rounded-2xl border border-border p-3">
            <div className="flex items-center justify-between gap-2">
              <p className="text-caption font-semibold text-foreground">
                {take ? 'Take back' : 'Give'} {unit === 'credit' ? 'utility credits' : 'balance'}
              </p>
              <select value={unit} onChange={(e) => setUnit(e.target.value as 'inr' | 'credit')} className="h-8 rounded-lg border border-border bg-surface px-2 text-small" aria-label="Give what">
                <option value="credit">Credits</option>
                <option value="inr">Balance ₹</option>
              </select>
            </div>
            <div className="flex gap-2">
              <Input className="w-32" inputMode="decimal" value={amount} onChange={(e) => setAmount(e.target.value.replace(/[^\d.]/g, ''))} placeholder="50" aria-label="Amount" />
              <Input value={note} maxLength={200} onChange={(e) => setNote(e.target.value)} placeholder="Note (e.g. free start)" aria-label="Note" />
            </div>
            <div className="flex items-center justify-between gap-2">
              <label className="flex items-center gap-2 text-small text-text-secondary">
                <Switch checked={take} onCheckedChange={setTake} /> Take back
              </label>
              <Button size="sm" disabled={!(Number(amount) > 0)} isLoading={credit.isPending} onClick={() => credit.mutate()}>
                {take ? 'Take back' : 'Give'} {Number(amount) > 0 ? (unit === 'credit' ? `${Number(amount)} credits` : rs(Number(amount))) : ''}
              </Button>
            </div>
          </div>

          {isLoading || !data ? (
            <SkeletonList rows={4} />
          ) : (
            <>
              <div className="grid grid-cols-3 gap-2 text-center">
                <Mini label="Sent" value={data.month.sent} />
                <Mini label="Read" value={data.month.read} />
                <Mini label="Spent" value={rs(data.month.spent)} />
              </div>
              {data.entries.length === 0 ? (
                <p className="text-center text-caption text-text-muted">No balance history yet.</p>
              ) : (
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {data.entries.map((e, i) => (
                    <li key={i} className="flex items-center justify-between gap-2 px-3 py-2 text-small">
                      <span className="min-w-0">
                        <span className="block font-semibold text-foreground">{e.label}</span>
                        <span className="block truncate text-text-muted">
                          {[e.note, e.at && new Date(e.at).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })].filter(Boolean).join(' · ')}
                        </span>
                      </span>
                      <span className={cn('shrink-0 text-right font-bold', e.amount >= 0 ? 'text-success' : 'text-foreground')}>
                        {e.amount >= 0 ? '+' : '−'}
                        {e.unit === 'credit' ? `${Math.abs(e.amount)} cr` : rs(Math.abs(e.amount))}
                        <span className="block text-[11px] font-normal text-text-muted">{e.unit === 'credit' ? `${e.balanceAfter} credits` : rs(e.balanceAfter)}</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </>
          )}
        </div>
      </SheetContent>
    </Sheet>
  )
}

function Stat({ icon, label, value, hint, tone }: { icon: React.ReactNode; label: string; value: string; hint?: string; tone?: 'success' | 'danger' }) {
  return (
    <Card padding="md" className="space-y-1">
      <p className="flex items-center gap-1.5 text-small font-medium text-text-secondary">
        {icon} {label}
      </p>
      <p className={cn('text-title font-extrabold', tone === 'danger' ? 'text-destructive' : tone === 'success' ? 'text-success' : 'text-foreground')}>{value}</p>
      {hint && <p className="text-small text-text-muted">{hint}</p>}
    </Card>
  )
}

function Mini({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="rounded-xl bg-surface-muted px-2 py-2.5">
      <p className="text-caption font-bold text-foreground">{value}</p>
      <p className="text-[11px] text-text-secondary">{label}</p>
    </div>
  )
}
