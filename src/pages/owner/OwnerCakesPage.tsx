import { useEffect, useMemo, useRef, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import {
  CakeSlice,
  Camera,
  Check,
  ChevronDown,
  Images,
  Loader2,
  MapPin,
  Minus,
  Pencil,
  Phone,
  Plus,
  Printer,
  Settings2,
  Trash2,
  X,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Sheet, SheetContent, SheetHeader, SheetTitle } from '@/components/ui/sheet'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { cakeService } from '@/features/cakes/cakeService'
import { CakeArt } from '@/features/cakes/CakeArt'
import { CakeImg } from '@/features/cakes/CakeImg'
import { PhotoSlots } from '@/features/cakes/PhotoSlots'
import { printJobCards } from '@/features/cakes/jobCard'
import { loadPrinter } from '@/features/pos/printing'
import { cakeLine, inr, kg, slotLabel } from '@/features/cakes/cakePrice'
import {
  CAKE_FOR_WHOM,
  CAKE_OCCASIONS,
  CAKE_STATUS,
  type CakeDesign,
  type CakeItem,
  type CakeOrder,
  type CakeSettings,
  type CakeStyle,
} from '@/features/cakes/cakeTypes'

const err = (e: unknown) =>
  toast.error(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

/** Custom cakes for the shop: incoming orders, the design gallery, rates and rules. */
export function OwnerCakesPage() {
  const [tab, setTab] = useState<'orders' | 'designs' | 'settings'>('orders')
  const settings = useQuery({
    queryKey: ['owner-cakes', 'settings'],
    queryFn: () => cakeService.settings(),
  })
  const qc = useQueryClient()
  const toggle = useMutation({
    mutationFn: (enabled: boolean) => cakeService.saveSettings({ enabled }),
    onSuccess: (s) => {
      qc.setQueryData(['owner-cakes', 'settings'], s)
      void qc.invalidateQueries({ queryKey: ['owner', 'business'] })
      toast.success(s.enabled ? 'Customers can order custom cakes now' : 'Cake orders are off')
    },
    onError: err,
  })

  return (
    <div className="space-y-4">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Custom cakes</h1>
          <p className="text-caption text-text-secondary">
            Customers design a cake from your rates — you accept, make it and hand it over.
          </p>
        </div>
        {settings.data && (
          <label className="flex items-center gap-3 rounded-full bg-surface px-4 py-2 shadow-sm ring-1 ring-border">
            <span className="text-caption font-semibold">
              {settings.data.enabled ? 'Taking cake orders' : 'Cake orders off'}
            </span>
            <Switch
              checked={settings.data.enabled}
              disabled={toggle.isPending}
              onCheckedChange={(v) => toggle.mutate(v)}
              aria-label="Take custom cake orders"
            />
          </label>
        )}
      </header>

      {settings.data && !settings.data.enabled && (
        <div className="flex flex-wrap items-center gap-3 rounded-2xl bg-pink-100 p-4 ring-1 ring-pink-200">
          <span className="text-2xl">🎂</span>
          <p className="flex-1 text-small text-pink-950">
            Check your flavours, rates and rules in Settings, add a few design photos, then switch
            cake orders on. Customers see “Design your own cake” on your shop page.
          </p>
          <Button size="sm" onClick={() => setTab('settings')}>
            Open settings
          </Button>
        </div>
      )}

      <div className="flex gap-1 rounded-full bg-surface-muted p-1">
        {(
          [
            ['orders', 'Cake orders', CakeSlice],
            ['designs', 'Designs', Images],
            ['settings', 'Settings', Settings2],
          ] as const
        ).map(([k, label, Icon]) => (
          <button
            key={k}
            type="button"
            onClick={() => setTab(k)}
            className={`flex min-h-10 flex-1 items-center justify-center gap-1.5 rounded-full px-3 text-caption font-semibold transition ${tab === k ? 'bg-surface text-foreground shadow-sm' : 'text-text-secondary'}`}
          >
            <Icon className="size-4" /> {label}
          </button>
        ))}
      </div>

      {tab === 'orders' && <OrdersTab />}
      {tab === 'designs' && settings.data && <DesignsTab settings={settings.data} />}
      {tab === 'settings' && settings.data && <SettingsTab initial={settings.data} />}
      {settings.isLoading && <Loader2 className="size-6 animate-spin text-primary" />}
    </div>
  )
}

/* ================================================================== */
/* Orders                                                              */
/* ================================================================== */
const TABS = [
  ['requests', 'Requests'],
  ['today', 'Today'],
  ['tomorrow', 'Tomorrow'],
  ['week', 'This week'],
  ['upcoming', 'All upcoming'],
  ['done', 'Done'],
] as const

function Thumb({ o, className }: { o: CakeOrder; className: string }) {
  const src = o.finishedThumbUrl ?? o.design?.thumbUrl ?? o.photos[0]?.thumbUrl
  return src ? (
    <CakeImg src={src} alt="" loading="lazy" className={`${className} object-cover`} />
  ) : (
    <div className={`${className} bg-pink-100`}>
      <CakeArt
        flavour={o.flavour}
        style={o.style}
        shape={o.shape}
        message={o.message}
        number={o.age}
        className="size-full"
      />
    </div>
  )
}

function OrdersTab() {
  const [params, setParams] = useSearchParams()
  const [tab, setTab] = useState<(typeof TABS)[number][0]>('requests')
  const openId = params.get('order')
  const qc = useQueryClient()
  const { data: business } = useOwnerBusiness()
  const list = useQuery({
    queryKey: ['owner-cakes', 'orders', tab],
    queryFn: () => cakeService.orders(tab),
    refetchInterval: 30_000,
  })
  const refresh = () => void qc.invalidateQueries({ queryKey: ['owner-cakes', 'orders'] })
  const counts = list.data?.counts
  const open = (id: string | null) => setParams(id ? { order: id } : {}, { replace: true })

  return (
    <div className="space-y-3">
      {/* The week ahead: how full each day is */}
      {list.data && (
        <div className="grid grid-cols-7 gap-1.5 rounded-2xl bg-surface p-3 ring-1 ring-border">
          {list.data.days.map((d) => {
            const dt = new Date(`${d.date}T00:00:00`)
            const pct = Math.min(100, Math.round(((d.booked ?? 0) / Math.max(1, d.max ?? 1)) * 100))
            return (
              <div key={d.date} className="text-center">
                <p className="text-[11px] font-semibold text-text-secondary">
                  {dt.toLocaleDateString('en-IN', { weekday: 'short' })} {dt.getDate()}
                </p>
                <div className="mx-auto mt-1 flex h-14 w-6 items-end overflow-hidden rounded-full bg-surface-muted">
                  <div
                    className={`w-full rounded-full ${d.state === 'closed' ? 'bg-gray-300' : pct >= 100 ? 'bg-red-500' : pct >= 70 ? 'bg-amber-500' : 'bg-teal-600'}`}
                    style={{ height: `${d.state === 'closed' ? 100 : Math.max(6, pct)}%` }}
                  />
                </div>
                <p className="mt-1 text-[11px] font-bold">
                  {d.state === 'closed' ? 'Closed' : pct >= 100 ? 'Full' : `${d.booked}/${d.max}`}
                </p>
              </div>
            )
          })}
        </div>
      )}

      <div className="-mx-1 flex gap-1.5 overflow-x-auto px-1 pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {TABS.map(([k, label]) => {
          const n =
            k === 'requests' || k === 'today' || k === 'tomorrow' || k === 'week'
              ? counts?.[k]
              : undefined
          return (
            <button
              key={k}
              type="button"
              onClick={() => setTab(k)}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-full px-4 text-caption font-semibold ring-1 transition ${tab === k ? 'bg-foreground text-background ring-foreground' : 'bg-surface ring-border'}`}
            >
              {label}
              {!!n && (
                <span
                  className={`rounded-full px-1.5 text-[11px] ${k === 'requests' ? 'bg-pink-600 text-white' : 'bg-surface-muted text-foreground'}`}
                >
                  {n}
                </span>
              )}
            </button>
          )
        })}
        {list.data && list.data.items.length > 0 && tab !== 'requests' && tab !== 'done' && (
          <Button
            size="sm"
            variant="outline"
            className="ml-auto shrink-0"
            onClick={() =>
              void printJobCards(
                list.data.items.filter((o) => o.status !== 'completed'),
                business?.name ?? 'Cake job card',
                loadPrinter(),
              ).catch((e: Error) => toast.error(e.message))
            }
          >
            <Printer className="mr-1.5 size-4" /> Print all job cards
          </Button>
        )}
      </div>

      {list.isLoading && <Loader2 className="size-6 animate-spin text-primary" />}
      {list.data && list.data.items.length === 0 && (
        <div className="rounded-2xl bg-surface p-8 text-center ring-1 ring-border">
          <p className="text-3xl">🎂</p>
          <p className="mt-1 font-semibold">
            {tab === 'requests' ? 'No new cake requests' : 'No cake orders here'}
          </p>
          {counts && counts.unpaid > 0 && (
            <p className="text-caption text-text-secondary">
              {counts.unpaid} accepted order{counts.unpaid > 1 ? 's' : ''} waiting for the advance —
              see All upcoming.
            </p>
          )}
        </div>
      )}

      <div className="grid gap-3 lg:grid-cols-2">
        {list.data?.items.map((o) =>
          tab === 'requests' ? (
            <RequestCard key={o.id} o={o} onOpen={() => open(o.id)} onDone={refresh} />
          ) : (
            <OrderRow key={o.id} o={o} onOpen={() => open(o.id)} />
          ),
        )}
      </div>

      <OrderSheet
        id={openId}
        onClose={() => open(null)}
        onChange={refresh}
        shopName={business?.name ?? ''}
      />
    </div>
  )
}

function OrderRow({ o, onOpen }: { o: CakeOrder; onOpen: () => void }) {
  return (
    <button
      type="button"
      onClick={onOpen}
      className="flex items-center gap-3 rounded-2xl bg-surface p-3 text-left shadow-sm ring-1 ring-border transition hover:shadow-md"
    >
      <div className="relative shrink-0">
        <Thumb o={o} className="size-16 rounded-xl" />
      </div>
      <div className="min-w-0 flex-1">
        <p className="text-caption font-bold text-pink-800">{o.when}</p>
        <p className="truncate font-semibold">
          {cakeLine(o)}
          {o.eggless ? ' · Eggless' : ''}
        </p>
        <p className="truncate text-small text-text-secondary">
          {o.code} · {o.name}
          {o.message ? ` · “${o.message}”` : ''}
        </p>
      </div>
      <div className="shrink-0 text-right">
        <span
          className={`inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${CAKE_STATUS[o.status].tone}`}
        >
          {CAKE_STATUS[o.status].label}
        </span>
        <p className="mt-1 text-caption font-bold">{inr(o.total)}</p>
        {o.balance > 0 && !['completed', 'declined', 'cancelled'].includes(o.status) && (
          <p className="text-[11px] text-text-secondary">due {inr(o.balance)}</p>
        )}
      </div>
    </button>
  )
}

function RequestCard({
  o,
  onOpen,
  onDone,
}: {
  o: CakeOrder
  onOpen: () => void
  onDone: () => void
}) {
  const [price, setPrice] = useState<number>(Math.round(o.estimate))
  const [flavour, setFlavour] = useState('')
  const [weight, setWeight] = useState('')
  const [declining, setDeclining] = useState(false)
  const [reason, setReason] = useState('')
  const quick = o.kind === 'quick'
  const act = useMutation({
    mutationFn: (v: { action: string; price?: number; reason?: string }) =>
      cakeService.act(o.id, v.action, {
        price: v.price,
        reason: v.reason,
        ...(quick && v.action === 'accept'
          ? {
              flavour: flavour.trim() || undefined,
              weight: Number(weight) > 0 ? Number(weight) : undefined,
            }
          : {}),
      }),
    onSuccess: (r) => {
      toast.success(
        r.status === 'declined'
          ? 'Declined — the customer is told.'
          : r.advanceStatus === 'due'
            ? `Accepted. The customer pays the ${inr(r.advanceAmount)} advance next.`
            : 'Accepted.',
      )
      onDone()
    },
    onError: err,
  })
  return (
    <div className="space-y-3 rounded-2xl bg-surface p-3 shadow-sm ring-1 ring-pink-200">
      <button type="button" onClick={onOpen} className="flex w-full gap-3 text-left">
        <Thumb o={o} className="size-20 shrink-0 rounded-xl" />
        <div className="min-w-0 flex-1">
          <p className="text-caption font-bold text-pink-800">
            {o.when} · {o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}
          </p>
          <p className="font-semibold">
            {cakeLine(o)}
            {o.eggless ? ' · Eggless' : ''}
          </p>
          <p className="text-small text-text-secondary">
            {[o.style, o.shape, o.design?.name].filter(Boolean).join(' · ')}
          </p>
          <p className="text-small text-text-secondary">
            {o.name} · {o.code}
            {o.photos.length ? ` · ${o.photos.length} photo${o.photos.length > 1 ? 's' : ''}` : ''}
          </p>
        </div>
      </button>
      {o.needsQuote ? (
        <div className="space-y-2 rounded-xl bg-amber-50 p-2.5">
          {quick ? (
            <>
              <p className="text-small text-amber-900">
                <b>Photo + note order.</b> Look at the photo{o.photos.length > 1 ? 's' : ''} and
                note{o.people ? `, for ${o.people} people` : ''} — then set your price:
              </p>
              {o.note && <p className="rounded-lg bg-white p-2 text-small">“{o.note}”</p>}
              <div className="flex gap-2">
                <input
                  value={flavour}
                  onChange={(e) => setFlavour(e.target.value.slice(0, 60))}
                  placeholder="Flavour (optional)"
                  className="h-11 min-w-0 flex-1 rounded-xl border border-border bg-white px-3"
                />
                <input
                  value={weight}
                  onChange={(e) => setWeight(e.target.value)}
                  inputMode="decimal"
                  placeholder="kg"
                  className="h-11 w-20 rounded-xl border border-border bg-white text-center"
                />
              </div>
            </>
          ) : (
            <p className="text-small text-amber-900">
              Their own design — your rates make it {inr(o.estimate)}. Set your price:
            </p>
          )}
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Less"
              onClick={() => setPrice((p) => Math.max(1, p - 50))}
              className="grid size-11 place-items-center rounded-full bg-white ring-1 ring-border"
            >
              <Minus className="size-4" />
            </button>
            <MoneyInput
              value={price}
              onChange={setPrice}
              className="h-11 w-28 rounded-xl border border-border bg-white text-center text-lg font-bold"
            />
            <button
              type="button"
              aria-label="More"
              onClick={() => setPrice((p) => p + 50)}
              className="grid size-11 place-items-center rounded-full bg-white ring-1 ring-border"
            >
              <Plus className="size-4" />
            </button>
            <Button
              className="ml-auto"
              disabled={act.isPending || price < 1}
              onClick={() => act.mutate({ action: 'accept', price })}
            >
              Send price
            </Button>
          </div>
        </div>
      ) : (
        <Button
          className="w-full"
          disabled={act.isPending}
          onClick={() => act.mutate({ action: 'accept' })}
        >
          <Check className="mr-1.5 size-4" /> Accept · {inr(o.estimate)}
        </Button>
      )}
      {declining ? (
        <div className="flex gap-2">
          <input
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="Why? e.g. fully booked that day"
            className="h-11 flex-1 rounded-xl border border-border px-3"
          />
          <Button
            variant="outline"
            disabled={act.isPending}
            onClick={() =>
              act.mutate({ action: 'decline', reason: reason || 'The shop can’t make this cake.' })
            }
          >
            Decline
          </Button>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-2">
          {!o.needsQuote && (
            <Button variant="outline" onClick={onOpen}>
              Change price
            </Button>
          )}
          <Button
            variant="outline"
            className={o.needsQuote ? 'col-span-2' : ''}
            onClick={() => setDeclining(true)}
          >
            Can’t make it
          </Button>
        </div>
      )}
    </div>
  )
}

// No separate "making" step: booked → ready is enough (old "making" orders count as booked).
const STAGES = ['Accepted', 'Booked', 'Ready', 'Handed over']
const STAGE_AT: Record<string, number> = {
  accepted: 0,
  confirmed: 1,
  making: 1,
  ready: 2,
  completed: 3,
}

/** Listee Pay fee on an amount, from the order's fee settings (what the shop sees). */
function feeOn(amount: number, pay: NonNullable<CakeOrder['pay']>) {
  const fee = Math.round(amount * pay.feePercent) / 100
  const gst = Math.round(fee * pay.gstPercent) / 100
  const total = Math.round((fee + gst) * 100) / 100
  return pay.feePayer === 'customer'
    ? { fee: total, customerPays: Math.round((amount + total) * 100) / 100, shopGets: amount }
    : { fee: total, customerPays: amount, shopGets: Math.round((amount - total) * 100) / 100 }
}

function OrderSheet({
  id,
  onClose,
  onChange,
  shopName,
}: {
  id: string | null
  onClose: () => void
  onChange: () => void
  shopName: string
}) {
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['owner-cakes', 'order', id],
    queryFn: () => cakeService.order(id!),
    enabled: !!id,
  })
  const [price, setPrice] = useState<number | null>(null)
  const [method, setMethod] = useState('cash')
  const [photo, setPhoto] = useState<File[]>([])
  const set = (o: CakeOrder) => {
    qc.setQueryData(['owner-cakes', 'order', id], o)
    onChange()
  }
  const act = useMutation({
    mutationFn: (v: { action: string; price?: number; reason?: string; method?: string }) =>
      cakeService.act(id!, v.action, v),
    onSuccess: (o) => {
      set(o)
      toast.success(CAKE_STATUS[o.status].label)
    },
    onError: err,
  })
  const upload = useMutation({
    mutationFn: (f: File) => cakeService.photo(id!, f),
    onSuccess: (o) => {
      set(o)
      setPhoto([])
      toast.success('Photo sent to the customer')
    },
    onError: err,
  })
  useEffect(() => {
    if (photo[0]) upload.mutate(photo[0])
  }, [photo]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => setPrice(null), [id])

  const o = q.data
  const at = o ? (STAGE_AT[o.status] ?? -1) : -1

  return (
    <Sheet open={!!id} onOpenChange={(v) => !v && onClose()}>
      <SheetContent side="right" className="w-full overflow-y-auto sm:max-w-lg">
        <SheetHeader>
          <SheetTitle>{o ? `Cake order ${o.code}` : 'Cake order'}</SheetTitle>
        </SheetHeader>
        {!o ? (
          <Loader2 className="m-6 size-6 animate-spin text-primary" />
        ) : (
          <div className="space-y-4 p-4">
            <div className="flex items-center gap-2 rounded-2xl bg-pink-700 p-3 text-white">
              <div className="min-w-0 flex-1">
                <p className="text-small opacity-85">
                  {o.fulfilment === 'pickup'
                    ? 'Pickup'
                    : o.fulfilment === 'midnight'
                      ? 'Midnight delivery'
                      : 'Delivery'}
                </p>
                <p className="text-lg font-extrabold">{o.when}</p>
              </div>
              {o.phone && (
                <a
                  href={`tel:${o.phone}`}
                  className="inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 font-semibold text-pink-800"
                >
                  <Phone className="size-4" /> Call
                </a>
              )}
            </div>

            {o.editedAt && o.status === 'requested' && (
              <p className="rounded-xl bg-violet-50 p-3 text-caption font-semibold text-violet-900">
                ✏️ The customer changed this order. Check it and send your price again.
              </p>
            )}
            {!['requested', 'declined', 'cancelled'].includes(o.status) && (
              <ol className="flex">
                {STAGES.map((s, i) => (
                  <li key={s} className="flex flex-1 flex-col items-center text-center">
                    <span
                      className={`grid size-7 place-items-center rounded-full text-[11px] font-bold ${i <= at ? 'bg-teal-700 text-white' : 'bg-surface-muted text-text-secondary'}`}
                    >
                      {i < at || o.status === 'completed' ? <Check className="size-3.5" /> : i + 1}
                    </span>
                    <span className="mt-1 text-[10px] font-semibold text-text-secondary">{s}</span>
                  </li>
                ))}
              </ol>
            )}
            {['declined', 'cancelled'].includes(o.status) && (
              <p className="rounded-xl bg-red-50 p-3 font-semibold text-red-800">
                {CAKE_STATUS[o.status].label}
                {o.reason ? ` — ${o.reason}` : ''}
                {o.advanceStatus === 'return'
                  ? ` · Give back the ${inr(o.advanceAmount)} advance.`
                  : ''}
              </p>
            )}

            <div className="flex gap-3">
              <Thumb o={o} className="size-28 shrink-0 rounded-2xl" />
              <div className="min-w-0">
                <p className="text-small text-text-secondary">Write on cake</p>
                <p className="text-xl font-extrabold leading-tight">
                  {o.message ? `“${o.message}”` : '— no message —'}
                </p>
                <p className="mt-1 text-small text-text-secondary">
                  {o.name} · {o.phone}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2 text-caption">
              {[
                [
                  'Weight',
                  o.weight
                    ? `${kg(o.weight)} · ${o.serves}`
                    : o.people
                      ? `For ${o.people} people · you decide`
                      : 'You decide',
                ],
                ['Flavour', o.flavour ?? 'See photo / note'],
                ['Egg', o.eggless ? 'Eggless' : 'With egg'],
                ['Style', o.style ?? '—'],
                ['Shape', o.shape ?? '—'],
                ['Design', o.design?.name ?? '—'],
                [
                  'Occasion',
                  [o.occasion, o.forWhom]
                    .filter(Boolean)
                    .map((w) => w!.charAt(0).toUpperCase() + w!.slice(1))
                    .join(' · ') || '—',
                ],
                ['Age', o.age ? `Turning ${o.age}` : '—'],
              ].map(([k, v]) => (
                <div key={k} className="rounded-xl bg-pink-100 p-2.5">
                  <p className="text-[11px] text-text-secondary">{k}</p>
                  <p className="font-bold">{v}</p>
                </div>
              ))}
            </div>
            {o.extras.length > 0 && (
              <p className="text-caption">
                <b>Extras:</b>{' '}
                {o.extras.map((e) => `${e.name}${e.qty > 1 ? ` × ${e.qty}` : ''}`).join(', ')}
              </p>
            )}
            {o.note && (
              <p className="rounded-xl bg-[#FFF4D6] p-3 text-caption font-semibold text-[#7A4A00]">
                {o.note}
              </p>
            )}
            {o.address && (
              <p className="flex gap-1.5 text-caption">
                <MapPin className="size-4 shrink-0 text-pink-700" />
                {o.address}
              </p>
            )}
            {(o.photos.length > 0 || o.printPhotoUrl) && (
              <div className="flex flex-wrap gap-2">
                {o.photos.map((p) => (
                  <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                    <CakeImg
                      src={p.thumbUrl}
                      alt="Customer photo"
                      className="size-20 rounded-xl object-cover ring-1 ring-border"
                    />
                  </a>
                ))}
                {o.printPhotoUrl && (
                  <a href={o.printPhotoUrl} target="_blank" rel="noreferrer" className="relative">
                    <CakeImg
                      src={o.printPhotoUrl}
                      alt="Photo to print"
                      className="size-20 rounded-xl object-cover ring-2 ring-pink-500"
                    />
                    <span className="absolute bottom-1 left-1 rounded bg-pink-700 px-1 text-[10px] font-bold text-white">
                      PRINT
                    </span>
                  </a>
                )}
              </div>
            )}
            {o.reaction === 'change' && (
              <p className="rounded-xl bg-amber-50 p-3 text-caption text-amber-900">
                <b>Customer asked for a change:</b> {o.changeNote}
              </p>
            )}
            {o.reaction === 'approved' && (
              <p className="rounded-xl bg-emerald-50 p-3 text-caption font-semibold text-emerald-800">
                Customer loved the photo ❤️
              </p>
            )}

            <div className="rounded-2xl bg-surface-muted p-3 text-caption">
              {o.breakdown.map((l) => (
                <div key={l.label} className="flex justify-between">
                  <span className="text-text-secondary">{l.label}</span>
                  <span>{inr(l.amount)}</span>
                </div>
              ))}
              <div className="mt-1 flex justify-between border-t border-border pt-1 font-bold">
                <span>
                  Total{o.price !== undefined && o.price !== o.estimate ? ' (your price)' : ''}
                </span>
                <span>{inr(o.total)}</span>
              </div>
              {o.advanceAmount > 0 && (
                <div className="flex justify-between">
                  <span>
                    Advance{' '}
                    {o.advanceStatus === 'paid'
                      ? `paid (${o.advanceMethod === 'online' ? 'Listee Pay' : o.advanceMethod})`
                      : o.advanceStatus}
                  </span>
                  <span>{inr(o.advanceAmount)}</span>
                </div>
              )}
              {o.pay && o.pay.feePaid > 0 && (
                <div className="flex justify-between text-text-secondary">
                  <span>
                    Listee Pay fee (incl. GST)
                    {o.pay.feePayer === 'customer' ? ' · paid by customer' : ''}
                  </span>
                  <span>{inr(o.pay.feePaid)}</span>
                </div>
              )}
              {o.balancePaid && o.balanceMethod !== 'refunded' && (
                <div className="flex justify-between font-bold text-emerald-700">
                  <span>Balance paid online</span>
                  <span>✓</span>
                </div>
              )}
              {!['completed', 'declined', 'cancelled'].includes(o.status) && !o.balancePaid && (
                <div className="flex justify-between font-bold text-pink-800">
                  <span>To collect</span>
                  <span>{inr(o.balance)}</span>
                </div>
              )}
            </div>

            {/* What to do next */}
            {(o.status === 'requested' ||
              (o.status === 'accepted' && o.advanceStatus !== 'paid')) && (
              <div className="space-y-2 rounded-2xl bg-pink-100 p-3">
                <p className="text-caption font-semibold">
                  {o.status === 'requested' ? 'Price for this cake' : 'Change the price'}
                </p>
                <div className="flex gap-2">
                  <MoneyInput
                    value={price ?? Math.round(o.total)}
                    onChange={setPrice}
                    className="h-11 w-32 rounded-xl border border-border bg-white text-center text-lg font-bold"
                  />
                  <Button
                    className="flex-1"
                    disabled={act.isPending}
                    onClick={() =>
                      act.mutate({ action: 'accept', price: price ?? Math.round(o.total) })
                    }
                  >
                    {o.status === 'requested' ? 'Accept & send' : 'Update & send'}
                  </Button>
                </div>
                {o.pay &&
                  (() => {
                    const amount = price ?? Math.round(o.total)
                    const f = feeOn(amount, o.pay)
                    return (
                      <p className="text-[12px] text-text-secondary">
                        {o.pay.via === 'listee'
                          ? 'Paid online through Listee Pay'
                          : 'If paid online'}
                        : fee {o.pay.feePercent}% + {o.pay.gstPercent}% GST = <b>{inr(f.fee)}</b>
                        {o.pay.feePayer === 'customer' ? (
                          <>
                            {' '}
                            (customer pays {inr(f.customerPays)}, you get {inr(f.shopGets)})
                          </>
                        ) : (
                          <>
                            {' '}
                            · you get <b>{inr(f.shopGets)}</b>
                          </>
                        )}
                      </p>
                    )
                  })()}
              </div>
            )}
            {o.status === 'accepted' && o.advanceStatus === 'due' && o.pay?.via === 'listee' && (
              <div className="space-y-2 rounded-2xl bg-sky-50 p-3 text-caption">
                <p className="font-semibold">
                  Waiting for the {inr(o.advanceAmount)} advance through Listee Pay.
                </p>
                {o.pay.advance && (
                  <p className="text-text-secondary">
                    Customer pays {inr(o.pay.advance.customerPays)} · Listee Pay fee{' '}
                    {inr(o.pay.advance.feeTotal)} (incl. GST) · you get{' '}
                    <b>{inr(o.pay.advance.shopGets)}</b>
                  </p>
                )}
                <Button
                  variant="outline"
                  className="w-full"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ action: 'confirm' })}
                >
                  Book without advance
                </Button>
              </div>
            )}
            {o.status === 'accepted' && o.advanceStatus === 'due' && o.pay?.via !== 'listee' && (
              <div className="space-y-2 rounded-2xl bg-sky-50 p-3">
                <p className="text-caption">
                  Waiting for the {inr(o.advanceAmount)} advance. Got it at the shop?
                </p>
                <div className="flex gap-1.5">
                  {['cash', 'upi', 'card'].map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setMethod(m)}
                      className={`min-h-10 flex-1 rounded-full text-caption font-semibold uppercase ring-1 ${method === m ? 'bg-foreground text-background ring-foreground' : 'bg-white ring-border'}`}
                    >
                      {m}
                    </button>
                  ))}
                </div>
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    disabled={act.isPending}
                    onClick={() => act.mutate({ action: 'advance', method })}
                  >
                    Advance received
                  </Button>
                  <Button
                    variant="outline"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ action: 'confirm' })}
                  >
                    Book without advance
                  </Button>
                </div>
              </div>
            )}
            {o.status === 'accepted' && o.advanceStatus === 'none' && (
              <p className="rounded-xl bg-sky-50 p-3 text-caption">
                Waiting for the customer to agree to your price.
              </p>
            )}

            {['confirmed', 'making', 'ready', 'completed'].includes(o.status) && (
              <div className="rounded-2xl bg-surface-muted p-3">
                <p className="mb-2 text-caption font-semibold">
                  <Camera className="mr-1 inline size-4" />
                  Photo of the finished cake{' '}
                  {o.finishedPhotoUrl ? '(the customer sees it)' : '— the customer will see it'}
                </p>
                {o.finishedThumbUrl && (
                  <CakeImg
                    src={o.finishedThumbUrl}
                    alt="Finished cake"
                    className="mb-2 size-28 rounded-xl object-cover"
                  />
                )}
                {upload.isPending ? (
                  <Loader2 className="size-5 animate-spin" />
                ) : (
                  <PhotoSlots
                    files={photo}
                    onChange={setPhoto}
                    max={1}
                    label={o.finishedPhotoUrl ? 'New photo' : 'Add photo'}
                  />
                )}
              </div>
            )}

            <div className="sticky bottom-0 -mx-4 space-y-2 border-t border-border bg-background/95 p-4 backdrop-blur">
              {['confirmed', 'making'].includes(o.status) && (
                <Button
                  className="w-full"
                  size="lg"
                  disabled={act.isPending}
                  onClick={() => act.mutate({ action: 'ready' })}
                >
                  Mark ready
                </Button>
              )}
              {o.status === 'ready' && (
                <>
                  {o.balance > 0 && (
                    <div className="flex gap-1.5">
                      {['cash', 'upi', 'card'].map((m) => (
                        <button
                          key={m}
                          type="button"
                          onClick={() => setMethod(m)}
                          className={`min-h-10 flex-1 rounded-full text-caption font-semibold uppercase ring-1 ${method === m ? 'bg-foreground text-background ring-foreground' : 'bg-white ring-border'}`}
                        >
                          {m}
                        </button>
                      ))}
                    </div>
                  )}
                  <Button
                    className="w-full"
                    size="lg"
                    disabled={act.isPending}
                    onClick={() => act.mutate({ action: 'complete', method })}
                  >
                    {o.balance > 0 ? `Collect ${inr(o.balance)} & hand over` : 'Hand over'}
                  </Button>
                </>
              )}
              <div className="flex gap-2">
                <Button
                  variant="outline"
                  className="flex-1"
                  onClick={() =>
                    void printJobCards([o], shopName, loadPrinter()).catch((e: Error) => toast.error(e.message))
                  }
                >
                  <Printer className="mr-1.5 size-4" /> Job card
                </Button>
                {['accepted', 'confirmed', 'making', 'ready'].includes(o.status) && (
                  <Button
                    variant="outline"
                    className="text-red-700"
                    disabled={act.isPending}
                    onClick={() => {
                      const r = window.prompt(
                        'Why cancel? The customer will see this.',
                        'Sorry, we can’t make this cake.',
                      )
                      if (r !== null) act.mutate({ action: 'cancel', reason: r })
                    }}
                  >
                    Cancel
                  </Button>
                )}
              </div>
            </div>
          </div>
        )}
      </SheetContent>
    </Sheet>
  )
}

/* ================================================================== */
/* Designs                                                             */
/* ================================================================== */
function DesignsTab({ settings }: { settings: CakeSettings }) {
  const qc = useQueryClient()
  const list = useQuery({
    queryKey: ['owner-cakes', 'designs'],
    queryFn: () => cakeService.designs(),
  })
  const [filter, setFilter] = useState<string>('all')
  const [editing, setEditing] = useState<CakeDesign | 'new' | null>(null)
  const refresh = () => void qc.invalidateQueries({ queryKey: ['owner-cakes', 'designs'] })
  const toggle = useMutation({
    mutationFn: (d: CakeDesign) => cakeService.saveDesign(d.id, { active: !d.active }),
    onSuccess: refresh,
    onError: err,
  })
  const remove = useMutation({
    mutationFn: (d: CakeDesign) => cakeService.deleteDesign(d.id),
    onSuccess: () => {
      refresh()
      toast.success('Design deleted')
    },
    onError: err,
  })

  const all = list.data ?? []
  const shown = all.filter((d) =>
    filter === 'all'
      ? true
      : filter === 'hidden'
        ? !d.active
        : d.occasions.includes(filter as never),
  )

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center gap-2">
        <p className="text-caption text-text-secondary">
          {all.filter((d) => d.active).length} showing · {all.filter((d) => !d.active).length}{' '}
          hidden
        </p>
        <Button className="ml-auto" onClick={() => setEditing('new')}>
          <Plus className="mr-1.5 size-4" /> Add designs
        </Button>
      </div>
      <div className="flex flex-wrap gap-1.5">
        {[
          ['all', 'All'],
          ...CAKE_OCCASIONS.map((o) => [o.value, o.label]),
          ['hidden', 'Hidden'],
        ].map(([k, l]) => (
          <button
            key={k}
            type="button"
            onClick={() => setFilter(k)}
            className={`min-h-9 rounded-full px-3 text-caption font-semibold ring-1 ${filter === k ? 'bg-foreground text-background ring-foreground' : 'bg-surface ring-border'}`}
          >
            {l}
          </button>
        ))}
      </div>
      {list.isLoading && <Loader2 className="size-6 animate-spin text-primary" />}
      {list.data && all.length === 0 && (
        <div className="rounded-2xl bg-surface p-8 text-center ring-1 ring-border">
          <p className="text-3xl">📸</p>
          <p className="mt-1 font-semibold">Add photos of cakes you make</p>
          <p className="text-caption text-text-secondary">
            Customers pick one, then choose flavour and size. A design can add a decoration charge.
          </p>
        </div>
      )}
      <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
        {shown.map((d) => (
          <div
            key={d.id}
            className={`overflow-hidden rounded-2xl bg-surface shadow-sm ring-1 ring-border ${d.active ? '' : 'opacity-60'}`}
          >
            <CakeImg
              src={d.thumbUrl ?? ''}
              alt={d.name}
              loading="lazy"
              className="aspect-square w-full object-cover"
            />
            <div className="space-y-1 p-2.5">
              <p className="truncate font-bold">{d.name}</p>
              <p className="text-small text-text-secondary">
                from {inr(d.fromPrice)}
                {d.extra > 0 ? ` · design +${inr(d.extra)}` : ''}
              </p>
              <div className="flex items-center justify-between pt-1">
                <Switch
                  checked={!!d.active}
                  onCheckedChange={() => toggle.mutate(d)}
                  aria-label={`Show ${d.name}`}
                />
                <span className="flex gap-1">
                  <button
                    type="button"
                    aria-label="Edit"
                    onClick={() => setEditing(d)}
                    className="grid size-9 place-items-center rounded-full hover:bg-surface-muted"
                  >
                    <Pencil className="size-4" />
                  </button>
                  <button
                    type="button"
                    aria-label="Delete"
                    onClick={() => window.confirm(`Delete “${d.name}”?`) && remove.mutate(d)}
                    className="grid size-9 place-items-center rounded-full text-red-700 hover:bg-red-50"
                  >
                    <Trash2 className="size-4" />
                  </button>
                </span>
              </div>
            </div>
          </div>
        ))}
      </div>
      {editing && (
        <DesignDialog
          design={editing === 'new' ? null : editing}
          settings={settings}
          onClose={() => setEditing(null)}
          onSaved={refresh}
        />
      )}
    </div>
  )
}

/**
 * Add designs in one go: pick several photos, choose once what they are good
 * for, save. Names, decoration charge, size, style and shape are optional.
 * Editing a saved design uses the same form for that one photo.
 */
function DesignDialog({
  design,
  settings,
  onClose,
  onSaved,
}: {
  design: CakeDesign | null
  settings: CakeSettings
  onClose: () => void
  onSaved: () => void
}) {
  const [photos, setPhotos] = useState<File[]>([])
  const [names, setNames] = useState<string[]>(design ? [design.name] : [])
  const [occasions, setOccasions] = useState<string[]>(design?.occasions ?? ['birthday'])
  const [forWhom, setForWhom] = useState<string[]>(design?.forWhom ?? ['anyone'])
  const [extra, setExtra] = useState(design?.extra ?? 0)
  const [minWeight, setMinWeight] = useState(design?.minWeight ?? settings.weights[0] ?? 1)
  const [style, setStyle] = useState<string>(design?.style ?? '')
  const [shape, setShape] = useState<string>(design?.shape ?? '')
  const [more, setMore] = useState(Boolean(design && (design.style || design.shape)))
  const [done, setDone] = useState(0)
  const saved = useRef(0)

  // The name a photo gets when left empty: "Birthday cake 3".
  const firstOccasion = CAKE_OCCASIONS.find((o) => occasions.includes(o.value))?.label ?? 'Cake'
  const autoName = (i: number) => `${firstOccasion} cake ${i + 1}`
  const nameAt = (i: number) => (names[i] ?? '').trim() || (design ? design.name : autoName(i))

  const common = {
    occasions,
    forWhom,
    extra,
    minWeight,
    style: style || null,
    shape: shape || null,
  }
  const save = useMutation({
    mutationFn: async () => {
      if (design) {
        return void (await cakeService.saveDesign(design.id, { ...common, name: nameAt(0), photo: photos[0] ?? null }))
      }
      saved.current = 0
      setDone(0)
      for (let i = 0; i < photos.length; i++) {
        await cakeService.addDesign({ ...common, name: nameAt(i).slice(0, 60), photo: photos[i] })
        saved.current = i + 1
        setDone(i + 1)
      }
    },
    onSuccess: () => {
      toast.success(design ? 'Design saved' : `${photos.length} design${photos.length === 1 ? '' : 's'} added`)
      onSaved()
      onClose()
    },
    onError: (e) => {
      // Some photos may already be saved: show them and keep the rest here.
      const n = saved.current
      if (!design && n > 0) {
        onSaved()
        setPhotos((p) => p.slice(n))
        setNames((x) => x.slice(n))
        setDone(0)
      }
      err(e)
    },
  })
  const toggleIn = (list: string[], v: string) =>
    list.includes(v) ? list.filter((x) => x !== v) : [...list, v]
  const cheapest = Math.min(...settings.flavours.filter((f) => f.on).map((f) => f.price), Infinity)
  const st = settings.styles.find((s) => s.name === style)
  const w = settings.weights.find((x) => x >= minWeight) ?? minWeight
  const from = Number.isFinite(cheapest)
    ? cheapest * w +
      (st ? (st.perKg ? st.price * w : st.price) : 0) +
      (settings.shapes.find((s) => s.name === shape)?.price ?? 0) +
      extra
    : extra
  const chip = (on: boolean) =>
    `min-h-10 rounded-full px-3.5 text-caption font-semibold ring-1 transition ${on ? 'bg-pink-700 text-white ring-pink-700' : 'bg-white text-foreground ring-pink-200 hover:ring-pink-400'}`
  const allOcc = occasions.length === CAKE_OCCASIONS.length
  const whoList = CAKE_FOR_WHOM.filter((f) => f.value !== 'family')
  const canSave = design ? true : photos.length > 0

  return (
    <Dialog open onOpenChange={(v) => !v && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{design ? 'Edit design' : 'Add cake designs'}</DialogTitle>
        </DialogHeader>
        <div className="space-y-5">
          <section className="space-y-2">
            <p className="text-body font-bold">
              {design ? 'Photo' : '1. Photos'}{' '}
              {!design && <span className="font-normal text-text-secondary">· pick many at once (up to 12)</span>}
            </p>
            <div className="flex items-start gap-3">
              {design?.thumbUrl && photos.length === 0 && (
                <CakeImg src={design.thumbUrl} alt="" className="size-24 rounded-2xl object-cover" />
              )}
              <PhotoSlots
                files={photos}
                onChange={(f) => {
                  setPhotos(f)
                  setNames((n) => (f.length < n.length && !design ? n.slice(0, f.length) : n))
                }}
                max={design ? 1 : 12}
                many={!design}
                label={design ? 'New photo' : 'Add photos'}
              />
            </div>
          </section>

          {(design || photos.length > 0) && (
            <section className="space-y-2">
              <p className="text-body font-bold">
                {design ? 'Name' : 'Names'} <span className="font-normal text-text-secondary">· optional</span>
              </p>
              <div className="grid gap-2 sm:grid-cols-2">
                {(design ? [0] : photos.map((_, i) => i)).map((i) => (
                  <input
                    key={i}
                    value={names[i] ?? ''}
                    onChange={(e) => {
                      const next = [...names]
                      next[i] = e.target.value.slice(0, 60)
                      setNames(next)
                    }}
                    placeholder={design ? design.name : autoName(i)}
                    aria-label={`Name of photo ${i + 1}`}
                    className="h-11 w-full rounded-xl border border-pink-200 bg-white px-3 focus:border-pink-500 focus:outline-none"
                  />
                ))}
              </div>
            </section>
          )}

          <section className="space-y-2">
            <p className="text-body font-bold">{design ? 'Good for' : '2. Good for'} <span className="font-normal text-text-secondary">· choose any</span></p>
            <div className="flex flex-wrap gap-1.5">
              <button type="button" onClick={() => setOccasions(allOcc ? [] : CAKE_OCCASIONS.map((o) => o.value))} className={chip(allOcc)}>
                ✨ All
              </button>
              {CAKE_OCCASIONS.map((o) => (
                <button key={o.value} type="button" onClick={() => setOccasions(toggleIn(occasions, o.value))} className={chip(occasions.includes(o.value))}>
                  {o.emoji} {o.label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2">
            <p className="text-body font-bold">{design ? 'Made for' : '3. Made for'} <span className="font-normal text-text-secondary">· choose any</span></p>
            <div className="flex flex-wrap gap-1.5">
              {whoList.map((f) => (
                <button key={f.value} type="button" onClick={() => setForWhom(toggleIn(forWhom, f.value))} className={chip(forWhom.includes(f.value))}>
                  {f.label}
                </button>
              ))}
            </div>
          </section>

          <section className="space-y-2 rounded-2xl bg-pink-50 p-3">
            <p className="text-body font-bold">
              Design price <span className="font-normal text-text-secondary">· optional</span>
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-body font-bold">+ ₹</span>
              <MoneyInput
                value={extra}
                onChange={setExtra}
                aria-label="Design price"
                className="h-12 w-32 rounded-xl border border-pink-200 bg-white px-3 text-center text-lg font-bold focus:border-pink-500 focus:outline-none"
              />
              <span className="min-w-0 flex-1 text-caption text-text-secondary">
                {extra > 0
                  ? `Customer pays cake price + ${inr(extra)} for this design`
                  : 'Leave empty if this design costs nothing extra'}
              </span>
            </div>
          </section>

          <section className="rounded-2xl ring-1 ring-pink-200">
            <button
              type="button"
              onClick={() => setMore(!more)}
              className="flex w-full items-center justify-between gap-2 p-3 text-left"
              aria-expanded={more}
            >
              <span>
                <span className="block text-body font-bold">More options</span>
                <span className="block text-caption text-text-secondary">Optional · smallest size, style, shape</span>
              </span>
              <ChevronDown className={`size-5 shrink-0 transition ${more ? 'rotate-180' : ''}`} aria-hidden />
            </button>
            {more && (
              <div className="grid grid-cols-2 gap-3 border-t border-pink-100 p-3">
                <label className="block">
                  <span className="text-caption font-semibold">Smallest size</span>
                  <select value={minWeight} onChange={(e) => setMinWeight(Number(e.target.value))} className="mt-1 h-11 w-full rounded-xl border border-pink-200 bg-white px-3">
                    {settings.weights.map((x) => (
                      <option key={x} value={x}>{kg(x)}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-caption font-semibold">Style</span>
                  <select value={style} onChange={(e) => setStyle(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-pink-200 bg-white px-3">
                    <option value="">Customer picks</option>
                    {settings.styles.filter((x) => x.on).map((x) => (
                      <option key={x.name} value={x.name}>{x.name}</option>
                    ))}
                  </select>
                </label>
                <label className="block">
                  <span className="text-caption font-semibold">Shape</span>
                  <select value={shape} onChange={(e) => setShape(e.target.value)} className="mt-1 h-11 w-full rounded-xl border border-pink-200 bg-white px-3">
                    <option value="">Customer picks</option>
                    {settings.shapes.filter((x) => x.on).map((x) => (
                      <option key={x.name} value={x.name}>{x.name}</option>
                    ))}
                  </select>
                </label>
              </div>
            )}
          </section>

          <p className="rounded-xl bg-pink-100 p-3 text-caption text-pink-950">
            Customers see: <b>from {inr(from)}</b> (cheapest flavour, {kg(w)}). The price goes up with flavour, size and extras.
          </p>
        </div>
        <DialogFooter>
          <Button variant="outline" onClick={onClose} disabled={save.isPending}>
            Cancel
          </Button>
          <Button disabled={save.isPending || !canSave} onClick={() => save.mutate()}>
            {save.isPending && <Loader2 className="mr-1.5 size-4 animate-spin" />}
            {save.isPending && !design
              ? `Saving ${done + 1} of ${photos.length}…`
              : design
                ? 'Save'
                : photos.length > 1
                  ? `Add ${photos.length} designs`
                  : 'Add design'}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ================================================================== */
/* Settings                                                            */
/* ================================================================== */
const ALL_WEIGHTS = [0.25, 0.5, 0.75, 1, 1.5, 2, 2.5, 3, 4, 5, 6, 8, 10]

/** Add any size: type a number, pick kg or gram. 750 + gram = 0.75 kg. */
function AddSize({ onAdd }: { onAdd: (kgValue: number) => void }) {
  const [n, setN] = useState(0)
  const [unit, setUnit] = useState<'g' | 'kg'>('g')
  const w = Math.round((unit === 'g' ? n / 1000 : n) * 100) / 100
  const ok = w >= 0.25 && w <= 50
  return (
    <div className="mt-3 flex flex-wrap items-center gap-2 rounded-xl bg-pink-50 p-2.5">
      <span className="text-caption font-semibold">Add a size</span>
      <MoneyInput
        value={n}
        onChange={setN}
        placeholder={unit === 'g' ? '750' : '1.5'}
        aria-label="Size"
        className="h-10 w-20 rounded-lg border border-border bg-white text-center font-bold"
      />
      <div className="flex overflow-hidden rounded-lg ring-1 ring-border" role="group" aria-label="Unit">
        {(['g', 'kg'] as const).map((u) => (
          <button
            key={u}
            type="button"
            onClick={() => setUnit(u)}
            aria-pressed={unit === u}
            className={`h-10 px-3 text-caption font-bold ${unit === u ? 'bg-pink-700 text-white' : 'bg-white'}`}
          >
            {u === 'g' ? 'gram' : 'kg'}
          </button>
        ))}
      </div>
      <Button
        size="sm"
        disabled={!ok}
        onClick={() => {
          onAdd(w)
          setN(0)
        }}
      >
        <Plus className="size-4" /> Add {ok ? kg(w) : ''}
      </Button>
      {n > 0 && !ok && (
        <span className="w-full text-caption text-red-700">Size must be between 250 g and 50 kg.</span>
      )}
    </div>
  )
}
const ALL_SLOTS = [
  '08:00-10:00',
  '10:00-12:00',
  '12:00-14:00',
  '14:00-16:00',
  '16:00-18:00',
  '18:00-20:00',
  '20:00-22:00',
]

function SettingsTab({ initial }: { initial: CakeSettings }) {
  const qc = useQueryClient()
  const [s, setS] = useState<CakeSettings>(initial)
  const [newDate, setNewDate] = useState('')
  const dirty = useMemo(() => JSON.stringify(s) !== JSON.stringify(initial), [s, initial])
  const up = (patch: Partial<CakeSettings>) => setS((x) => ({ ...x, ...patch }))
  const save = useMutation({
    mutationFn: () => {
      const { onlineAdvance: _o, midnightSlot: _m, ...body } = s // eslint-disable-line @typescript-eslint/no-unused-vars
      return cakeService.saveSettings(body)
    },
    onSuccess: (r) => {
      qc.setQueryData(['owner-cakes', 'settings'], r)
      setS(r)
      toast.success('Saved ✓')
    },
    onError: err,
  })
  const preview = s.flavours.filter((f) => f.on)[0]

  return (
    <div className="space-y-4 pb-24">
      <Box n={1} title="Flavours" hint="Price per kg. Turn off what you don’t make.">
        <ItemList
          items={s.flavours}
          onChange={(flavours) => up({ flavours })}
          unit="/kg"
          addLabel="Add flavour"
        />
      </Box>

      <Box n={2} title="Sizes & eggless" hint="Tap the sizes you make. Need another size? Add it below in kg or gram.">
        <div className="flex flex-wrap gap-1.5">
          {[...new Set([...ALL_WEIGHTS, ...s.weights])].sort((a, b) => a - b).map((w) => (
            <button
              key={w}
              type="button"
              onClick={() =>
                up({
                  weights: s.weights.includes(w)
                    ? s.weights.filter((x) => x !== w)
                    : [...s.weights, w].sort((a, b) => a - b),
                })
              }
              className={`min-h-10 rounded-full px-3.5 text-caption font-semibold ring-1 ${s.weights.includes(w) ? 'bg-pink-700 text-white ring-pink-700' : 'ring-border'}`}
            >
              {kg(w)}
            </button>
          ))}
        </div>
        <AddSize
          onAdd={(w) =>
            s.weights.includes(w)
              ? toast.info(`${kg(w)} is already on`)
              : up({ weights: [...s.weights, w].sort((a, b) => a - b) })
          }
        />
        <div className="mt-3 flex flex-wrap items-center gap-3 rounded-xl bg-surface-muted p-3">
          <Switch
            checked={s.eggless}
            onCheckedChange={(eggless) => up({ eggless })}
            aria-label="Make eggless cakes"
          />
          <span className="font-semibold">Eggless cakes</span>
          {s.eggless && (
            <NumberBox
              label="extra ₹/kg"
              value={s.egglessExtra}
              onChange={(egglessExtra) => up({ egglessExtra })}
              step={10}
            />
          )}
        </div>
      </Box>

      <Box n={3} title="Styles, shapes & extras">
        <p className="mb-1 text-caption font-semibold">Styles</p>
        <StyleList
          items={s.styles}
          onChange={(styles) => up({ styles })}
          slowHours={s.slowLeadHours}
        />
        <p className="mb-1 mt-4 text-caption font-semibold">Shapes</p>
        <ItemList items={s.shapes} onChange={(shapes) => up({ shapes })} addLabel="Add shape" />
        <p className="mb-1 mt-4 text-caption font-semibold">Extras</p>
        <ItemList items={s.extras} onChange={(extras) => up({ extras })} addLabel="Add extra" />
      </Box>

      <Box n={4} title="Rules">
        <div className="grid gap-2 sm:grid-cols-2">
          <NumberBox
            label="Order at least (hours before)"
            value={s.leadHours}
            onChange={(leadHours) => up({ leadHours })}
            step={6}
          />
          <NumberBox
            label="Slow styles need (hours)"
            value={s.slowLeadHours}
            onChange={(slowLeadHours) => up({ slowLeadHours })}
            step={6}
          />
          <NumberBox
            label="Cakes a day (max)"
            value={s.maxPerDay}
            onChange={(maxPerDay) => up({ maxPerDay })}
            step={1}
            min={1}
          />
          <NumberBox
            label="Take orders up to (days ahead)"
            value={s.maxDaysAhead}
            onChange={(maxDaysAhead) => up({ maxDaysAhead })}
            step={1}
            min={1}
          />
          <NumberBox
            label="Free cancel until (hours before)"
            value={s.cancelHours}
            onChange={(cancelHours) => up({ cancelHours })}
            step={6}
          />
          <NumberBox
            label="Message length (letters)"
            value={s.messageMax}
            onChange={(messageMax) => up({ messageMax })}
            step={5}
            min={10}
          />
        </div>
        <p className="mb-1 mt-4 text-caption font-semibold">Advance to book</p>
        <div className="grid grid-cols-3 gap-1.5">
          {(
            [
              ['none', 'No advance'],
              ['half', '50%'],
              ['full', 'Full'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => up({ advanceMode: v })}
              className={`min-h-10 rounded-full text-caption font-semibold ring-1 ${s.advanceMode === v ? 'bg-foreground text-background ring-foreground' : 'ring-border'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="mb-1 mt-3 text-caption font-semibold">How the advance is paid</p>
        <div className="grid grid-cols-2 gap-1.5">
          {(
            [
              ['listee', 'Listee Pay (online)'],
              ['shop', 'I take it myself'],
            ] as const
          ).map(([v, l]) => (
            <button
              key={v}
              type="button"
              onClick={() => up({ advanceVia: v })}
              className={`min-h-10 rounded-full text-caption font-semibold ring-1 ${(s.advanceVia ?? 'listee') === v ? 'bg-foreground text-background ring-foreground' : 'ring-border'}`}
            >
              {l}
            </button>
          ))}
        </div>
        <p className="mt-1 text-small text-text-secondary">
          {(s.advanceVia ?? 'listee') === 'listee'
            ? `Safe for both sides: the customer pays the advance online in the app or on the website, and the cake is booked at once. Listee Pay fee: ${s.listeePay?.percent ?? 3}% + ${s.listeePay?.gstPercent ?? 18}% GST on it${s.listeePay?.payer === 'customer' ? ', added to what the customer pays' : ', taken from what you get'}. The rest can be paid at the counter or online.`
            : s.onlineAdvance
              ? 'Customers pay the advance online in the app, or you mark it received at the shop.'
              : 'Customers pay the advance at the shop or to your UPI ID, and you tap “Advance received”.'}
        </p>
        <p className="mb-1 mt-4 text-caption font-semibold">Pickup & delivery</p>
        <div className="space-y-2">
          <ToggleRow label="Pickup from shop" on={s.pickup} onChange={(pickup) => up({ pickup })} />
          <ToggleRow
            label="Home delivery"
            on={s.delivery}
            onChange={(delivery) => up({ delivery })}
          >
            {s.delivery && (
              <NumberBox
                label="fee ₹"
                value={s.deliveryFee}
                onChange={(deliveryFee) => up({ deliveryFee })}
                step={10}
              />
            )}
          </ToggleRow>
          <ToggleRow
            label="Midnight delivery (11:30 pm)"
            on={s.midnight}
            onChange={(midnight) => up({ midnight })}
          >
            {s.midnight && (
              <NumberBox
                label="fee ₹"
                value={s.midnightFee}
                onChange={(midnightFee) => up({ midnightFee })}
                step={10}
              />
            )}
          </ToggleRow>
        </div>
        <p className="mb-1 mt-4 text-caption font-semibold">Pickup / delivery times</p>
        <div className="flex flex-wrap gap-1.5">
          {ALL_SLOTS.map((sl) => (
            <button
              key={sl}
              type="button"
              onClick={() =>
                up({
                  slots: s.slots.includes(sl)
                    ? s.slots.filter((x) => x !== sl)
                    : [...s.slots, sl].sort(),
                })
              }
              className={`min-h-10 rounded-full px-3 text-caption font-semibold ring-1 ${s.slots.includes(sl) ? 'bg-pink-700 text-white ring-pink-700' : 'ring-border'}`}
            >
              {slotLabel(sl)}
            </button>
          ))}
        </div>
        <p className="mb-1 mt-4 text-caption font-semibold">Days you don’t take cake orders</p>
        <div className="flex flex-wrap items-center gap-1.5">
          {s.closedDates.map((d) => (
            <span
              key={d}
              className="inline-flex min-h-9 items-center gap-1 rounded-full bg-surface-muted pl-3 pr-1 text-caption font-semibold"
            >
              {new Date(`${d}T00:00:00`).toLocaleDateString('en-IN', {
                day: 'numeric',
                month: 'short',
              })}
              <button
                type="button"
                aria-label="Remove"
                onClick={() => up({ closedDates: s.closedDates.filter((x) => x !== d) })}
                className="grid size-7 place-items-center rounded-full hover:bg-black/10"
              >
                <X className="size-3.5" />
              </button>
            </span>
          ))}
          <input
            type="date"
            value={newDate}
            onChange={(e) => setNewDate(e.target.value)}
            className="h-9 rounded-full border border-border px-3 text-caption"
          />
          <Button
            size="sm"
            variant="outline"
            disabled={!newDate}
            onClick={() => {
              up({ closedDates: [...new Set([...s.closedDates, newDate])].sort() })
              setNewDate('')
            }}
          >
            Add day
          </Button>
        </div>
      </Box>

      <Box n={5} title="Price">
        <div className="space-y-2">
          {(
            [
              [
                'auto',
                'Show the price straight away',
                'Worked out from your rates above. With an online advance the customer pays straight away — no price to send.',
              ],
              [
                'quote',
                'I send the price after I see the order',
                'Customers see “about ₹…”; you set the final price.',
              ],
            ] as const
          ).map(([v, l, h]) => (
            <button
              key={v}
              type="button"
              onClick={() => up({ priceMode: v })}
              className={`block w-full rounded-xl p-3 text-left ring-1 ${s.priceMode === v ? 'bg-pink-200 ring-2 ring-pink-600' : 'ring-border'}`}
            >
              <span className="font-semibold">{l}</span>
              <span className="block text-small text-text-secondary">{h}</span>
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="text-caption font-semibold">Note for customers (optional)</span>
          <input
            value={s.note ?? ''}
            onChange={(e) => up({ note: e.target.value.slice(0, 300) })}
            placeholder="All cakes are made fresh. Fondant cakes need 2 days."
            className="mt-1 h-11 w-full rounded-xl border border-border px-3"
          />
        </label>
        {s.priceMode !== 'quote' && s.advanceMode !== 'none' && (s.advanceVia ?? 'listee') === 'listee' && (
          <p className="mt-3 rounded-xl bg-emerald-50 p-3 text-caption text-emerald-900">
            ✅ Customers pay {s.advanceMode === 'full' ? 'the full amount' : 'the 50% advance'} online while ordering a design.
            You and the customer both get the order on WhatsApp once it is paid. Cakes from the customer’s own photo still wait for your price.
          </p>
        )}
        {preview && (
          <p className="mt-3 rounded-xl bg-pink-100 p-3 text-caption">
            Customers see:{' '}
            <b>
              {preview.name} 1 kg {inr(preview.price)}
            </b>
            {s.eggless && s.egglessExtra > 0 ? ` · eggless +${inr(s.egglessExtra)}/kg` : ''} · order{' '}
            {s.leadHours} h ahead ·{' '}
            {s.advanceMode === 'none'
              ? 'pay at pickup'
              : s.advanceMode === 'half'
                ? '50% advance'
                : 'pay in full'}
          </p>
        )}
      </Box>

      <div className="fixed inset-x-0 bottom-16 z-20 flex justify-center px-4 lg:bottom-6 lg:left-64">
        <Button
          size="lg"
          className="min-w-56 shadow-premium"
          disabled={!dirty || save.isPending}
          onClick={() => save.mutate()}
        >
          {save.isPending ? <Loader2 className="mr-1.5 size-4 animate-spin" /> : null}
          {dirty ? 'Save changes' : 'Saved ✓'}
        </Button>
      </div>
    </div>
  )
}

function Box({
  n,
  title,
  hint,
  children,
}: {
  n: number
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-2xl bg-surface p-4 shadow-sm ring-1 ring-border">
      <h2 className="flex items-center gap-2 font-bold">
        <span className="grid size-6 place-items-center rounded-full bg-pink-700 text-[11px] font-bold text-white">
          {n}
        </span>
        {title}
      </h2>
      {hint && <p className="text-caption text-text-secondary">{hint}</p>}
      <div className="mt-3">{children}</div>
    </section>
  )
}

function NumberBox({
  label,
  value,
  onChange,
  step = 1,
  min = 0,
}: {
  label: string
  value: number
  onChange: (v: number) => void
  step?: number
  min?: number
}) {
  return (
    <div className="flex items-center justify-between gap-2 rounded-xl bg-surface-muted p-2 pl-3">
      <span className="text-caption">{label}</span>
      <span className="flex items-center gap-1">
        <button
          type="button"
          aria-label="Less"
          onClick={() => onChange(Math.max(min, value - step))}
          className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-border"
        >
          <Minus className="size-3.5" />
        </button>
        <MoneyInput
          value={value}
          onChange={(v) => onChange(Math.max(min, v))}
          className="h-9 w-16 rounded-lg border border-border bg-white text-center font-bold"
        />
        <button
          type="button"
          aria-label="More"
          onClick={() => onChange(value + step)}
          className="grid size-9 place-items-center rounded-full bg-white ring-1 ring-border"
        >
          <Plus className="size-3.5" />
        </button>
      </span>
    </div>
  )
}

function ToggleRow({
  label,
  on,
  onChange,
  children,
}: {
  label: string
  on: boolean
  onChange: (v: boolean) => void
  children?: React.ReactNode
}) {
  return (
    <div className="flex flex-wrap items-center gap-3 rounded-xl bg-surface-muted p-3">
      <Switch checked={on} onCheckedChange={onChange} aria-label={label} />
      <span className="font-semibold">{label}</span>
      <span className="ml-auto">{children}</span>
    </div>
  )
}

function ItemList({
  items,
  onChange,
  unit = '',
  addLabel,
}: {
  items: CakeItem[]
  onChange: (v: CakeItem[]) => void
  unit?: string
  addLabel: string
}) {
  const set = (i: number, patch: Partial<CakeItem>) =>
    onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  return (
    <div className="space-y-1.5">
      {items.map((it, i) => (
        <div
          key={i}
          className={`flex items-center gap-2 rounded-xl bg-surface-muted p-2 ${it.on ? '' : 'opacity-60'}`}
        >
          <Switch
            checked={it.on}
            onCheckedChange={(on) => set(i, { on })}
            aria-label={`Offer ${it.name}`}
          />
          <input
            value={it.name}
            onChange={(e) => set(i, { name: e.target.value.slice(0, 40) })}
            className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 font-semibold focus:border-border focus:bg-white"
          />
          <span className="text-caption text-text-secondary">₹</span>
          <MoneyInput
            value={it.price}
            onChange={(price) => set(i, { price })}
            className="h-10 w-20 rounded-lg border border-border bg-white text-center font-bold"
          />
          {unit && <span className="w-7 text-caption text-text-secondary">{unit}</span>}
          <button
            type="button"
            aria-label={`Remove ${it.name}`}
            onClick={() => onChange(items.filter((_, n) => n !== i))}
            className="grid size-9 place-items-center rounded-full text-text-secondary hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() => onChange([...items, { name: '', price: 0, on: true }])}
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-caption font-semibold text-pink-700 hover:bg-pink-50"
      >
        <Plus className="size-4" /> {addLabel}
      </button>
    </div>
  )
}

function StyleList({
  items,
  onChange,
  slowHours,
}: {
  items: CakeStyle[]
  onChange: (v: CakeStyle[]) => void
  slowHours: number
}) {
  const set = (i: number, patch: Partial<CakeStyle>) =>
    onChange(items.map((x, n) => (n === i ? { ...x, ...patch } : x)))
  return (
    <div className="space-y-1.5">
      {items.map((it, i) => (
        <div
          key={i}
          className={`flex flex-wrap items-center gap-2 rounded-xl bg-surface-muted p-2 ${it.on ? '' : 'opacity-60'}`}
        >
          <Switch
            checked={it.on}
            onCheckedChange={(on) => set(i, { on })}
            aria-label={`Offer ${it.name}`}
          />
          <input
            value={it.name}
            onChange={(e) => set(i, { name: e.target.value.slice(0, 40) })}
            className="h-10 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 font-semibold focus:border-border focus:bg-white"
          />
          <span className="text-caption text-text-secondary">+₹</span>
          <MoneyInput
            value={it.price}
            onChange={(price) => set(i, { price })}
            className="h-10 w-20 rounded-lg border border-border bg-white text-center font-bold"
          />
          <select
            value={it.perKg ? 'kg' : 'once'}
            onChange={(e) => set(i, { perKg: e.target.value === 'kg' })}
            className="h-10 rounded-lg border border-border bg-white px-2 text-caption"
          >
            <option value="kg">per kg</option>
            <option value="once">once</option>
          </select>
          <label className="flex items-center gap-1 text-caption">
            <input
              type="checkbox"
              checked={it.slow}
              onChange={(e) => set(i, { slow: e.target.checked })}
              className="size-4 accent-pink-600"
            />{' '}
            needs {slowHours} h
          </label>
          <button
            type="button"
            aria-label={`Remove ${it.name}`}
            onClick={() => onChange(items.filter((_, n) => n !== i))}
            className="grid size-9 place-items-center rounded-full text-text-secondary hover:bg-red-50 hover:text-red-700"
          >
            <Trash2 className="size-4" />
          </button>
        </div>
      ))}
      <button
        type="button"
        onClick={() =>
          onChange([...items, { name: '', price: 0, perKg: true, slow: false, on: true }])
        }
        className="inline-flex min-h-10 items-center gap-1.5 rounded-full px-3 text-caption font-semibold text-pink-700 hover:bg-pink-50"
      >
        <Plus className="size-4" /> Add style
      </button>
    </div>
  )
}

/** A money / number box that stays empty instead of showing 0, so typing
 *  "250" never becomes "0250". 0 shows only as a light placeholder. */
function MoneyInput({
  value,
  onChange,
  className = '',
  placeholder = '0',
  ...rest
}: {
  value: number
  onChange: (v: number) => void
  className?: string
  placeholder?: string
} & Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'>) {
  const [draft, setDraft] = useState(value ? String(value) : '')
  // Follow changes made from outside (the − / + buttons, a reset).
  useEffect(() => {
    setDraft((d) => (Number(d || 0) === value ? d : value ? String(value) : ''))
  }, [value])
  return (
    <input
      {...rest}
      type="text"
      inputMode="decimal"
      enterKeyHint="done"
      placeholder={placeholder}
      value={draft}
      onFocus={(e) => e.currentTarget.select()}
      onChange={(e) => {
        const clean = e.target.value.replace(/[^\d.]/g, '').replace(/(\..*)\./g, '$1')
        setDraft(clean)
        const n = Number(clean)
        onChange(Number.isFinite(n) ? Math.max(0, Math.round(n * 100) / 100) : 0)
      }}
      className={`placeholder:text-slate-300 ${className}`}
    />
  )
}
