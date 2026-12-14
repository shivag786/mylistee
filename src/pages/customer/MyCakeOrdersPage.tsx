import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, Check, ChevronRight, Copy, Loader2, MapPin, Phone } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { cakeService } from '@/features/cakes/cakeService'
import { CakeArt } from '@/features/cakes/CakeArt'
import { CakeImg } from '@/features/cakes/CakeImg'
import { PhotoSlots } from '@/features/cakes/PhotoSlots'
import { cakeLine, inr } from '@/features/cakes/cakePrice'
import { CAKE_STATUS, type CakeOrder } from '@/features/cakes/cakeTypes'
import { loadRazorpay } from '@/features/payments/razorpay'
import { OrderKindTabs } from '@/features/orders/OrderKindTabs'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'

/** The customer's custom cake orders, upcoming first. */
export function MyCakeOrdersPage() {
  const { data, isLoading } = useQuery({
    queryKey: ['my-cakes'],
    queryFn: () => cakeService.mine(),
  })
  const open = (data ?? []).filter((o) =>
    ['requested', 'accepted', 'confirmed', 'making', 'ready'].includes(o.status),
  )
  const past = (data ?? []).filter((o) => !open.includes(o))

  return (
    <div className="mx-auto max-w-2xl space-y-5 px-4 py-6">
      <OrderKindTabs active="cakes" />
      <h1 className="font-heading text-2xl font-extrabold">My cake orders</h1>
      {isLoading && <Loader2 className="size-6 animate-spin text-pink-600" />}
      {data && data.length === 0 && (
        <div className="rounded-3xl bg-gradient-to-br from-pink-50 to-amber-50 p-8 text-center">
          <p className="text-4xl">🎂</p>
          <p className="mt-2 font-bold">No cake orders yet</p>
          <p className="text-text-secondary">Open a bakery and tap “Custom cake”.</p>
        </div>
      )}
      {open.length > 0 && <List title="Coming up" items={open} />}
      {past.length > 0 && <List title="Past" items={past} dim />}
    </div>
  )
}

function Thumb({ o, className }: { o: CakeOrder; className: string }) {
  const src = o.finishedThumbUrl ?? o.design?.thumbUrl ?? o.photos[0]?.thumbUrl
  return src ? (
    <CakeImg src={src} alt="" loading="lazy" className={`${className} object-cover`} />
  ) : (
    <div className={`${className} bg-[#FEF8EA]`}>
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

function List({ title, items, dim }: { title: string; items: CakeOrder[]; dim?: boolean }) {
  return (
    <section>
      <h2 className="mb-2 text-small font-semibold uppercase tracking-wider text-text-muted">
        {title}
      </h2>
      <div className="space-y-2">
        {items.map((o) => (
          <Link
            key={o.id}
            to={ROUTES.cakeOrder(o.id)}
            className={`flex items-center gap-3 rounded-2xl bg-white p-3 shadow-sm ring-1 ring-black/5 transition hover:shadow-md ${dim ? 'opacity-75' : ''}`}
          >
            <Thumb o={o} className="size-16 shrink-0 rounded-2xl" />
            <div className="min-w-0 flex-1">
              <p className="truncate font-bold">{o.business?.name}</p>
              <p className="truncate text-small text-text-secondary">
                {cakeLine(o)} · {o.when}
              </p>
              <span
                className={`mt-1 inline-block rounded-full px-2 py-0.5 text-[11px] font-bold ${CAKE_STATUS[o.status].tone}`}
              >
                {statusText(o)}
              </span>
            </div>
            <ChevronRight className="size-5 text-text-muted" />
          </Link>
        ))}
      </div>
    </section>
  )
}

function statusText(o: CakeOrder): string {
  if (o.status === 'requested') return 'Waiting for the shop'
  if (o.status === 'accepted')
    return o.advanceStatus === 'due' ? `Pay ${inr(o.advanceAmount)} advance` : 'Confirm the price'
  return CAKE_STATUS[o.status].label
}

const STEPS: { key: string; label: string }[] = [
  { key: 'requested', label: 'Sent' },
  { key: 'accepted', label: 'Accepted' },
  { key: 'confirmed', label: 'Booked' },
  { key: 'ready', label: 'Ready' },
  { key: 'completed', label: 'Done' },
]

/** One cake order: where it is, what to pay, the shop's photo of the cake. */
export function CakeOrderPage() {
  const { id = '' } = useParams<{ id: string }>()
  const qc = useQueryClient()
  const q = useQuery({
    queryKey: ['my-cake', id],
    queryFn: () => cakeService.one(id),
    refetchInterval: 30_000,
  })
  const [changeNote, setChangeNote] = useState('')
  const [asking, setAsking] = useState(false)
  const set = (o: CakeOrder) => {
    qc.setQueryData(['my-cake', id], o)
    void qc.invalidateQueries({ queryKey: ['my-cakes'] })
  }
  const err = (e: unknown) =>
    toast.error(e instanceof ApiError ? e.message : 'Something went wrong. Please try again.')

  const pay = useMutation({
    mutationFn: async (part: 'advance' | 'balance') => {
      const { checkout } = await cakeService.pay(id, part)
      const Razorpay = await loadRazorpay()
      const r = await new Promise<{
        razorpay_order_id: string
        razorpay_payment_id: string
        razorpay_signature: string
      }>((resolve, reject) => {
        const rz = new Razorpay({
          key: checkout.keyId,
          amount: checkout.amount,
          currency: checkout.currency,
          name: checkout.name,
          description: checkout.description,
          image: checkout.logo ?? undefined,
          order_id: checkout.orderId,
          prefill: checkout.prefill,
          theme: { color: checkout.themeColor ?? undefined },
          handler: resolve,
          modal: { confirm_close: true, ondismiss: () => reject(new Error('dismissed')) },
        })
        rz.open()
      })
      return cakeService.verify(id, {
        razorpayOrderId: r.razorpay_order_id,
        razorpayPaymentId: r.razorpay_payment_id,
        razorpaySignature: r.razorpay_signature,
      })
    },
    onSuccess: (o, part) => {
      set(o)
      toast.success(
        part === 'balance'
          ? 'All paid — just pick up your cake!'
          : 'Advance paid — your cake is booked!',
      )
    },
    onError: (e) =>
      e instanceof Error && e.message === 'dismissed'
        ? toast.info('Payment not finished.')
        : err(e),
  })
  const confirm = useMutation({
    mutationFn: () => cakeService.confirm(id),
    onSuccess: (o) => {
      set(o)
      toast.success('Order confirmed.')
    },
    onError: err,
  })
  const cancel = useMutation({
    mutationFn: () => cakeService.cancel(id),
    onSuccess: (o) => {
      set(o)
      toast.success('Order cancelled.')
    },
    onError: err,
  })
  const react = useMutation({
    mutationFn: (v: { r: 'approved' | 'change'; note?: string }) =>
      cakeService.react(id, v.r, v.note),
    onSuccess: (o) => {
      set(o)
      setAsking(false)
      toast.success(
        o.reaction === 'change' ? 'Sent to the shop.' : 'Thanks! The shop will be happy.',
      )
    },
    onError: err,
  })

  const o = q.data
  if (q.isLoading || !o) {
    return (
      <div className="grid min-h-[60dvh] place-items-center">
        <Loader2 className="size-8 animate-spin text-pink-600" />
      </div>
    )
  }

  // An older "making" order sits on Booked (there is no separate making step now).
  const at = STEPS.findIndex((s) => s.key === (o.status === 'making' ? 'confirmed' : o.status))
  const feeAdv =
    o.pay?.advance && o.pay.feePayer === 'customer' && o.pay.advance.feeTotal > 0
      ? o.pay.advance
      : null
  const feeBal =
    o.pay?.balance && o.pay.feePayer === 'customer' && o.pay.balance.feeTotal > 0
      ? o.pay.balance
      : null
  const dropped = o.status === 'declined' || o.status === 'cancelled'
  const freeCancel = new Date(o.freeCancelUntil).getTime() > Date.now()

  return (
    <div className="mx-auto max-w-2xl space-y-4 px-4 py-5 pb-16">
      <div className="flex items-center gap-2">
        <Link
          to={ROUTES.cakeOrders}
          className="grid size-11 place-items-center rounded-full hover:bg-black/5"
          aria-label="My cake orders"
        >
          <ArrowLeft className="size-5" />
        </Link>
        <div className="min-w-0">
          <p className="text-small text-text-secondary">Cake order {o.code}</p>
          <h1 className="truncate font-heading text-xl font-extrabold">{o.business?.name}</h1>
        </div>
        {o.business?.phone && (
          <a
            href={`tel:${o.business.phone}`}
            className="ml-auto inline-flex min-h-11 items-center gap-1.5 rounded-full bg-white px-4 font-semibold ring-1 ring-black/10"
          >
            <Phone className="size-4" /> Call
          </a>
        )}
      </div>

      {/* Where it is */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        {dropped ? (
          <p className="font-bold text-red-700">
            {o.status === 'declined' ? 'The shop can’t make this cake' : 'Cancelled'}
            {o.reason ? ` — ${o.reason}` : ''}
          </p>
        ) : (
          <ol className="flex items-start">
            {STEPS.map((s, i) => (
              <li key={s.key} className="flex flex-1 flex-col items-center text-center">
                <span
                  className={`grid size-8 place-items-center rounded-full text-small font-bold ${i <= at ? 'bg-pink-700 text-white' : 'bg-black/10 text-text-secondary'}`}
                >
                  {i < at || o.status === 'completed' ? <Check className="size-4" /> : i + 1}
                </span>
                <span
                  className={`mt-1 text-[11px] font-semibold ${i === at ? 'text-pink-800' : 'text-text-secondary'}`}
                >
                  {s.label}
                </span>
              </li>
            ))}
          </ol>
        )}
        <p className="mt-3 rounded-2xl bg-pink-50 p-3 text-center font-bold text-pink-900">
          {o.fulfilment === 'pickup' ? 'Pickup' : 'Delivery'} · {o.when}
        </p>
        {o.status === 'requested' && (
          <p className="mt-2 text-center text-caption text-text-secondary">
            The shop is looking at your order. You’ll get a message when they reply.
          </p>
        )}
      </section>

      {/* Money to sort out */}
      {o.status === 'accepted' && (
        <section className="rounded-3xl bg-amber-50 p-4 ring-1 ring-amber-200">
          <p className="font-heading text-lg font-extrabold text-amber-950">
            The shop accepted your cake 🎉
          </p>
          <p className="mt-1 text-amber-900">
            Price {inr(o.total)}
            {o.priceChanged && o.estimate > 0 ? ` (you saw about ${inr(o.estimate)})` : ''}.{' '}
            {o.advanceStatus === 'due'
              ? `Pay ${inr(o.advanceAmount)} advance to book it.`
              : 'Tap to confirm your order.'}
          </p>
          {o.reason && <p className="mt-1 text-caption text-amber-900">Shop says: “{o.reason}”</p>}
          {o.advanceStatus === 'due' ? (
            o.payOnline ? (
              <>
                <button
                  type="button"
                  onClick={() => pay.mutate('advance')}
                  disabled={pay.isPending}
                  className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-pink-700 font-bold text-white disabled:opacity-60"
                >
                  {pay.isPending && <Loader2 className="size-4 animate-spin" />} Pay{' '}
                  {inr(feeAdv ? feeAdv.customerPays : o.advanceAmount)} advance
                </button>
                {feeAdv && (
                  <p className="mt-1.5 text-center text-small text-amber-900">
                    {inr(o.advanceAmount)} advance + {inr(feeAdv.feeTotal)} Listee Pay fee (
                    {o.pay!.feePercent}% + GST)
                  </p>
                )}
                <p className="mt-1 text-center text-small text-amber-900">
                  🔒 Paid safely through Listee Pay. The rest you pay at{' '}
                  {o.fulfilment === 'pickup' ? 'pickup' : 'delivery'} or online.
                </p>
              </>
            ) : (
              <div className="mt-3 rounded-2xl bg-white p-3 text-caption">
                <p className="font-semibold">
                  Pay the advance at the shop{o.upiId ? ' or by UPI' : ''}. The shop marks it
                  received and your cake is booked.
                </p>
                {o.upiId && (
                  <button
                    type="button"
                    onClick={() =>
                      void navigator.clipboard
                        ?.writeText(o.upiId!)
                        .then(() => toast.success('UPI ID copied'))
                    }
                    className="mt-2 inline-flex min-h-11 items-center gap-2 rounded-full bg-[#FEF8EA] px-4 font-bold"
                  >
                    UPI: {o.upiId} <Copy className="size-4" />
                  </button>
                )}
              </div>
            )
          ) : (
            <button
              type="button"
              onClick={() => confirm.mutate()}
              disabled={confirm.isPending}
              className="mt-3 min-h-12 w-full rounded-full bg-pink-700 font-bold text-white disabled:opacity-60"
            >
              Confirm at {inr(o.total)}
            </button>
          )}
        </section>
      )}

      {/* What is left, paid before pickup so the counter is quick */}
      {o.payBalanceOnline && (
        <section className="rounded-3xl bg-emerald-50 p-4 ring-1 ring-emerald-200">
          <p className="font-heading text-lg font-extrabold text-emerald-950">
            Pay the rest now, skip the wait
          </p>
          <p className="mt-1 text-emerald-900">
            {inr(o.balance)} left
            {o.advanceStatus === 'paid' ? ` after your ${inr(o.advanceAmount)} advance` : ''}. Pay
            it here and just {o.fulfilment === 'pickup' ? 'pick up' : 'receive'} your cake.
          </p>
          <button
            type="button"
            onClick={() => pay.mutate('balance')}
            disabled={pay.isPending}
            className="mt-3 inline-flex min-h-12 w-full items-center justify-center gap-2 rounded-full bg-emerald-700 font-bold text-white disabled:opacity-60"
          >
            {pay.isPending && <Loader2 className="size-4 animate-spin" />} Pay{' '}
            {inr(feeBal ? feeBal.customerPays : o.balance)}
          </button>
          {feeBal && (
            <p className="mt-1.5 text-center text-small text-emerald-900">
              {inr(o.balance)} + {inr(feeBal.feeTotal)} Listee Pay fee ({o.pay!.feePercent}% + GST)
            </p>
          )}
          <p className="mt-2 text-center text-small text-emerald-900">
            Or pay at the shop as usual.
          </p>
        </section>
      )}

      {/* The shop's photo of the cake */}
      {o.finishedPhotoUrl && (
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
          <CakeImg
            src={o.finishedPhotoUrl}
            alt="Your cake"
            className="aspect-square w-full object-cover"
          />
          <div className="p-4">
            <p className="font-heading font-extrabold">Your cake, from the shop 📸</p>
            {o.reaction === 'approved' && (
              <p className="mt-1 font-semibold text-emerald-700">You loved it ❤️</p>
            )}
            {o.reaction === 'change' && (
              <p className="mt-1 text-caption text-amber-800">
                You asked: “{o.changeNote}”. The shop will call if needed.
              </p>
            )}
            {['confirmed', 'making', 'ready'].includes(o.status) && !o.reaction && !asking && (
              <div className="mt-3 grid grid-cols-2 gap-2">
                <button
                  type="button"
                  onClick={() => react.mutate({ r: 'approved' })}
                  className="min-h-12 rounded-full bg-emerald-600 font-bold text-white"
                >
                  Looks perfect
                </button>
                <button
                  type="button"
                  onClick={() => setAsking(true)}
                  className="min-h-12 rounded-full bg-white font-bold ring-1 ring-black/15"
                >
                  Ask for a change
                </button>
              </div>
            )}
            {asking && (
              <div className="mt-3 space-y-2">
                <textarea
                  value={changeNote}
                  onChange={(e) => setChangeNote(e.target.value.slice(0, 300))}
                  rows={2}
                  placeholder="e.g. a little more pink on the side"
                  className="w-full rounded-2xl border border-black/10 px-3 py-2"
                />
                <button
                  type="button"
                  disabled={changeNote.trim().length < 3 || react.isPending}
                  onClick={() => react.mutate({ r: 'change', note: changeNote })}
                  className="min-h-11 w-full rounded-full bg-pink-700 font-bold text-white disabled:opacity-50"
                >
                  Send to shop
                </button>
              </div>
            )}
          </div>
        </section>
      )}

      {o.canEdit && <EditCakeOrder o={o} onSaved={set} />}

      {/* The cake */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        <div className="flex gap-3">
          <Thumb o={o} className="size-24 shrink-0 rounded-2xl" />
          <div className="min-w-0">
            <p className="font-heading font-extrabold">{o.design?.name ?? 'Custom cake'}</p>
            <p className="text-caption text-text-secondary">
              {cakeLine(o)}
              {o.eggless ? ' · Eggless' : ''}
              {o.serves ? ` · serves ${o.serves}` : ''}
            </p>
            <p className="text-caption text-text-secondary">
              {[o.style, o.shape].filter(Boolean).join(' · ')}
            </p>
            {o.message && <p className="mt-1 font-semibold">“{o.message}”</p>}
          </div>
        </div>
        {o.extras.length > 0 && (
          <p className="mt-3 text-caption">
            <span className="text-text-secondary">Extras: </span>
            {o.extras.map((e) => `${e.name}${e.qty > 1 ? ` × ${e.qty}` : ''}`).join(', ')}
          </p>
        )}
        {o.note && (
          <p className="mt-2 rounded-2xl bg-[#FFF4D6] p-3 text-caption text-[#7A4A00]">{o.note}</p>
        )}
        {o.photos.length > 0 && (
          <div className="mt-3 flex gap-2">
            {o.photos.map((p) => (
              <a key={p.url} href={p.url} target="_blank" rel="noreferrer">
                <CakeImg
                  src={p.thumbUrl}
                  alt="Your photo"
                  loading="lazy"
                  className="size-20 rounded-xl object-cover"
                />
              </a>
            ))}
          </div>
        )}
        {o.address && (
          <p className="mt-3 flex gap-1.5 text-caption">
            <MapPin className="size-4 shrink-0 text-pink-700" />
            {o.address}
          </p>
        )}
      </section>

      {/* Price */}
      <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
        {o.breakdown.map((l) => (
          <div key={l.label} className="flex justify-between text-caption">
            <span className="text-text-secondary">{l.label}</span>
            <span>{inr(l.amount)}</span>
          </div>
        ))}
        {o.price !== undefined && o.price !== o.estimate && (
          <div className="flex justify-between text-caption">
            <span className="text-text-secondary">Shop’s price</span>
            <span>{inr(o.price)}</span>
          </div>
        )}
        <div className="mt-2 flex justify-between border-t border-black/10 pt-2 font-extrabold">
          <span>Total</span>
          <span>{inr(o.total)}</span>
        </div>
        {o.advanceStatus === 'paid' && (
          <div className="flex justify-between text-caption text-emerald-700">
            <span>Advance paid</span>
            <span>− {inr(o.advanceAmount)}</span>
          </div>
        )}
        {o.pay && o.pay.feePaid > 0 && o.pay.feePayer === 'customer' && (
          <div className="flex justify-between text-caption text-text-secondary">
            <span>Listee Pay fee paid (incl. GST)</span>
            <span>{inr(o.pay.feePaid)}</span>
          </div>
        )}
        {o.balancePaid && o.balanceMethod !== 'refunded' && (
          <div className="flex justify-between font-bold text-emerald-700">
            <span>Balance paid online</span>
            <span>✓</span>
          </div>
        )}
        {['confirmed', 'making', 'ready'].includes(o.status) && !o.balancePaid && (
          <div className="flex justify-between font-bold">
            <span>To pay at {o.fulfilment === 'pickup' ? 'pickup' : 'delivery'}</span>
            <span>{inr(o.balance)}</span>
          </div>
        )}
        {o.advanceStatus === 'refunded' && (
          <p className="mt-2 text-caption text-emerald-700">Your advance is being refunded.</p>
        )}
        {o.advanceStatus === 'return' && (
          <p className="mt-2 text-caption text-emerald-700">
            The shop will give back your advance.
          </p>
        )}
        {o.advanceStatus === 'kept' && (
          <p className="mt-2 text-caption text-text-secondary">
            Cancelled late, so the advance stays with the shop.
          </p>
        )}
      </section>

      {o.canCancel && (
        <button
          type="button"
          onClick={() => {
            const msg =
              o.advanceStatus === 'paid' && !freeCancel
                ? 'It’s too close to the day — the advance stays with the shop. Cancel anyway?'
                : 'Cancel this cake order?'
            if (window.confirm(msg)) cancel.mutate()
          }}
          className="min-h-11 w-full rounded-full text-caption font-semibold text-red-700 hover:bg-red-50"
        >
          Cancel order{freeCancel ? ' (free)' : ''}
        </button>
      )}
    </div>
  )
}

/**
 * Change the order before the advance is paid: day and time, size, flavour,
 * message, a note and more photos. It goes back to the shop, which sends the
 * price again.
 */
function EditCakeOrder({ o, onSaved }: { o: CakeOrder; onSaved: (o: CakeOrder) => void }) {
  const [open, setOpen] = useState(false)
  const shop = useQuery({
    queryKey: ['cake-page', o.business?.slug],
    queryFn: () => cakeService.page(o.business!.slug),
    enabled: open && !!o.business?.slug,
  })
  const [date, setDate] = useState(o.date)
  const [slot, setSlot] = useState(o.slot)
  const [weight, setWeight] = useState<number | undefined>(o.weight)
  const [flavour, setFlavour] = useState(o.flavour ?? '')
  const [eggless, setEggless] = useState(o.eggless)
  const [message, setMessage] = useState(o.message ?? '')
  const [note, setNote] = useState(o.note ?? '')
  const [photos, setPhotos] = useState<File[]>([])
  const save = useMutation({
    mutationFn: () =>
      cakeService.edit(o.id, {
        date,
        slot,
        weight: o.kind === 'design' ? weight : undefined,
        flavour: flavour || undefined,
        eggless,
        message,
        note,
        photos,
      }),
    onSuccess: (n) => {
      onSaved(n)
      setOpen(false)
      setPhotos([])
      toast.success('Changes sent. The shop will send the price again.')
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : 'Could not save. Please try again.'),
  })
  const s = shop.data?.settings
  const days = (shop.data?.days ?? []).filter((d) => d.state === 'open' || d.date === o.date)
  const room = Math.max(0, 3 - o.photos.length)

  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="min-h-12 w-full rounded-full bg-white font-bold text-pink-800 ring-1 ring-pink-200"
      >
        ✏️ Change or add something
      </button>
    )
  }
  return (
    <section className="space-y-3 rounded-3xl bg-white p-4 shadow-sm ring-1 ring-pink-200">
      <div>
        <p className="font-heading text-lg font-extrabold">Change your order</p>
        <p className="text-caption text-text-secondary">
          The shop will check your changes and send the price again
          {o.status === 'accepted' ? ' (the current price goes away)' : ''}.
        </p>
      </div>
      {!s ? (
        <Loader2 className="size-5 animate-spin text-pink-600" />
      ) : (
        <>
          <div className="grid grid-cols-2 gap-2">
            <label className="text-caption font-semibold">
              Day
              <select
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-black/10 bg-white px-2"
              >
                {days.map((d) => (
                  <option key={d.date} value={d.date}>
                    {new Date(`${d.date}T00:00:00`).toLocaleDateString('en-IN', {
                      weekday: 'short',
                      day: 'numeric',
                      month: 'short',
                    })}
                  </option>
                ))}
              </select>
            </label>
            <label className="text-caption font-semibold">
              Time
              <select
                value={slot}
                onChange={(e) => setSlot(e.target.value)}
                className="mt-1 h-11 w-full rounded-xl border border-black/10 bg-white px-2"
              >
                {Array.from(new Set([...s.slots, o.slot])).map((x) => (
                  <option key={x} value={x}>
                    {x.replace('-', ' – ')}
                  </option>
                ))}
              </select>
            </label>
          </div>
          {o.kind === 'design' && (
            <div className="grid grid-cols-2 gap-2">
              <label className="text-caption font-semibold">
                Size
                <select
                  value={weight}
                  onChange={(e) => setWeight(Number(e.target.value))}
                  className="mt-1 h-11 w-full rounded-xl border border-black/10 bg-white px-2"
                >
                  {Array.from(new Set([...s.weights, ...(o.weight ? [o.weight] : [])]))
                    .sort((a, b) => a - b)
                    .map((w) => (
                      <option key={w} value={w}>
                        {w} kg
                      </option>
                    ))}
                </select>
              </label>
              <label className="text-caption font-semibold">
                Flavour
                <select
                  value={flavour}
                  onChange={(e) => setFlavour(e.target.value)}
                  className="mt-1 h-11 w-full rounded-xl border border-black/10 bg-white px-2"
                >
                  {s.flavours.map((f) => (
                    <option key={f.name} value={f.name}>
                      {f.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
          )}
          {s.eggless && (
            <label className="flex min-h-11 items-center gap-2 text-caption font-semibold">
              <input
                type="checkbox"
                checked={eggless}
                onChange={(e) => setEggless(e.target.checked)}
                className="size-5 accent-pink-700"
              />{' '}
              Eggless
            </label>
          )}
          <label className="block text-caption font-semibold">
            Message on the cake
            <input
              value={message}
              onChange={(e) => setMessage(e.target.value.slice(0, s.messageMax))}
              className="mt-1 h-11 w-full rounded-xl border border-black/10 px-3"
            />
          </label>
          <label className="block text-caption font-semibold">
            Anything to add?
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value.slice(0, 1000))}
              rows={3}
              placeholder="e.g. add a gold topper, less sugar"
              className="mt-1 w-full rounded-xl border border-black/10 px-3 py-2"
            />
          </label>
          {room > 0 && (
            <PhotoSlots files={photos} onChange={setPhotos} max={room} label="Add photo" />
          )}
        </>
      )}
      <div className="grid grid-cols-2 gap-2">
        <button
          type="button"
          onClick={() => setOpen(false)}
          className="min-h-12 rounded-full font-bold ring-1 ring-black/15"
        >
          Back
        </button>
        <button
          type="button"
          disabled={!s || save.isPending}
          onClick={() => save.mutate()}
          className="inline-flex min-h-12 items-center justify-center gap-2 rounded-full bg-pink-700 font-bold text-white disabled:opacity-60"
        >
          {save.isPending && <Loader2 className="size-4 animate-spin" />} Send changes
        </button>
      </div>
    </section>
  )
}
