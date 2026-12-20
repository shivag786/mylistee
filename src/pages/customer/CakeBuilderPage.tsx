import { useEffect, useMemo, useState } from 'react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'
import { useMutation, useQuery } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import {
  ArrowLeft,
  Camera,
  Check,
  ChevronDown,
  ChevronRight,
  Loader2,
  Minus,
  Plus,
  Sparkles,
} from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { SignInDialog } from '@/features/auth/components/SignInDialog'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { cakeService } from '@/features/cakes/cakeService'
import { CakeArt } from '@/features/cakes/CakeArt'
import { CakeImg } from '@/features/cakes/CakeImg'
import { PhotoSlots } from '@/features/cakes/PhotoSlots'
import { payCakeOnline } from '@/features/cakes/payCake'
import { advanceFor, inr, kg, priceCake, serves, slotLabel } from '@/features/cakes/cakePrice'
import {
  CAKE_FOR_WHOM,
  CAKE_OCCASIONS,
  type CakeDesign,
  type CakeForWhom,
  type CakeFulfilment,
  type CakeOccasion,
} from '@/features/cakes/cakeTypes'

const STEPS = ['Occasion', 'Design', 'Flavour & size', 'Message', 'Date', 'Check'] as const
const ymd = (d: Date) =>
  `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`

const PEOPLE = [5, 10, 15, 20, 30, 50]

type Mode = 'choose' | 'quick' | 'design'

/**
 * Two ways in. Quick: send a photo and/or a note, the day, pickup or delivery
 * — the shop sends the price. Or design your own cake, in six short steps. Only flavour, size and the day are
 * needed — every other step can be skipped — and the price updates with every
 * tap. The shop accepts (and may adjust the price) before any money is paid.
 */
export function CakeBuilderPage() {
  const { slug = '' } = useParams<{ slug: string }>()
  const navigate = useNavigate()
  const { user, isAuthenticated } = useAuth()
  const page = useQuery({
    queryKey: ['cakes', slug],
    queryFn: () => cakeService.page(slug),
    enabled: !!slug,
  })
  const s = page.data?.settings ?? null
  const designs = page.data?.designs ?? []

  // Each screen (and each design step) is its own history entry, so the
  // phone's back button goes one step back instead of leaving the page.
  const location = useLocation()
  const at = (location.state as { cake?: { mode: Mode; step: number; view?: string } } | null)?.cake
  const mode: Mode = at?.mode ?? 'choose'
  const step = at?.step ?? 0
  // A design opened to see it fully; the phone's back closes it.
  const viewing = at?.view ?? null
  const openDesign = (id: string) =>
    navigate(location.pathname + location.search, { state: { cake: { mode, step, view: id } } })
  const go = (m: Mode, st = 0) =>
    navigate(location.pathname + location.search, { state: { cake: { mode: m, step: st } } })
  const back = () => navigate(-1)
  // Opened fresh on a later step (a reload, or back from a sent order): the
  // answers are gone, so start again from the first screen.
  useEffect(() => {
    if (at && at.mode !== 'choose') navigate(location.pathname + location.search, { replace: true, state: null })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [people, setPeople] = useState<number | null>(null)
  const [occasion, setOccasion] = useState<CakeOccasion | null>(null)
  const [forWhom, setForWhom] = useState<CakeForWhom | null>(null)
  const [age, setAge] = useState<number | null>(null)
  const [designId, setDesignId] = useState<string | 'own' | null>(null)
  const [photos, setPhotos] = useState<File[]>([])
  const [showAll, setShowAll] = useState(false)
  const [flavour, setFlavour] = useState<string | null>(null)
  const [weight, setWeight] = useState<number | null>(null)
  const [eggless, setEggless] = useState(false)
  const [style, setStyle] = useState<string | null>(null)
  const [shape, setShape] = useState<string | null>(null)
  const [message, setMessage] = useState('')
  const [printPhoto, setPrintPhoto] = useState<File[]>([])
  const [extras, setExtras] = useState<Record<string, number>>({})
  const [note, setNote] = useState('')
  const [fulfilment, setFulfilment] = useState<CakeFulfilment>('pickup')
  const [address, setAddress] = useState('')
  const [date, setDate] = useState<string | null>(null)
  const [slot, setSlot] = useState<string | null>(null)
  // Quick (photo) order: which folded part is open.
  const [fold, setFold] = useState<'note' | 'size' | 'when' | 'you' | null>('when')
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [signIn, setSignIn] = useState(false)
  const [paying, setPaying] = useState(false)

  // Sensible starting cake: the shop's first flavour, 1 kg, its first style and shape.
  useEffect(() => {
    if (!s) return
    setFlavour((f) => f ?? s.flavours[0]?.name ?? null)
    setWeight((w) => w ?? s.weights.find((x) => x >= 1) ?? s.weights[0] ?? null)
    setStyle((x) => x ?? s.styles[0]?.name ?? null)
    setShape((x) => x ?? s.shapes[0]?.name ?? null)
    setFulfilment((f) => (f === 'pickup' && !s.pickup ? (s.delivery ? 'delivery' : 'midnight') : f))
  }, [s])

  useEffect(() => {
    if (user) {
      setName((n) => n || user.name || '')
      setPhone((p) => p || user.phone || '')
    }
  }, [user])

  const design = designs.find((d) => d.id === designId) ?? null
  const priced = useMemo(
    () =>
      s
        ? priceCake(s, { flavour, weight, eggless, style, shape, extras, fulfilment }, design)
        : null,
    [s, flavour, weight, eggless, style, shape, extras, fulfilment, design],
  )
  const quote = !!s && (s.priceMode === 'quote' || (designId === 'own' && photos.length > 0))
  const isPhotoStyle = (style ?? '').toLowerCase().includes('photo')

  function pickDesign(d: CakeDesign | null) {
    setDesignId(d?.id ?? null)
    if (!d || !s) return
    if (d.style && s.styles.some((x) => x.name === d.style)) setStyle(d.style)
    if (d.shape && s.shapes.some((x) => x.name === d.shape)) setShape(d.shape)
    if ((weight ?? 0) < d.minWeight) setWeight(s.weights.find((w) => w >= d.minWeight) ?? weight)
  }

  // Days the customer can pick, and the slots still possible on the chosen day.
  const now = Date.now()
  const leadHours = mode === 'quick' ? (s?.leadHours ?? 24) : (priced?.leadHours ?? 24)
  const leadMs = leadHours * 3600_000
  const slotsFor = (day: string) => {
    if (!s) return []
    const list = fulfilment === 'midnight' ? [s.midnightSlot] : s.slots
    return list.map((sl) => ({
      slot: sl,
      ok: new Date(`${day}T${sl.slice(0, 5)}:00`).getTime() >= now + leadMs,
    }))
  }
  const days = (page.data?.days ?? []).map((d) => ({
    ...d,
    possible: d.state === 'open' && slotsFor(d.date).some((x) => x.ok),
  }))
  useEffect(() => {
    // A change of style or delivery can make the picked day or time too soon.
    if (date && !days.find((d) => d.date === date)?.possible) setDate(null)
    if (date && slot && !slotsFor(date).find((x) => x.slot === slot)?.ok) setSlot(null)
  }, [leadHours, fulfilment]) // eslint-disable-line react-hooks/exhaustive-deps

  const send = useMutation({
    mutationFn: () =>
      mode === 'quick'
        ? cakeService.create(slug, {
            mode: 'quick',
            people,
            eggless: eggless && !!s?.eggless,
            extras: [],
            note,
            fulfilment,
            address,
            date: date!,
            slot: slot!,
            name,
            phone,
            photos,
          })
        : cakeService.create(slug, {
            designId: designId && designId !== 'own' ? designId : null,
            occasion,
            forWhom,
            age,
            flavour: flavour!,
            weight: weight!,
            eggless,
            style,
            shape,
            extras: Object.entries(extras)
              .filter(([, q]) => q > 0)
              .map(([n, q]) => ({ name: n, qty: q })),
            message,
            note,
            fulfilment,
            address,
            date: date!,
            slot: slot!,
            name,
            phone,
            photos: designId === 'own' ? photos : [],
            printPhoto: isPhotoStyle ? (printPhoto[0] ?? null) : null,
          }),
    onSuccess: async (order) => {
      // Pay now: the price is the shop's own, so pay the advance straight away.
      if (order.status === 'accepted' && order.advanceStatus === 'due' && order.payOnline) {
        setPaying(true)
        try {
          await payCakeOnline(order.id)
          toast.success('Paid — your cake is booked! 🎂', 'The shop and you both get the order on WhatsApp.')
        } catch (e) {
          toast.info(
            e instanceof Error && e.message === 'dismissed'
              ? 'Payment not finished. Your order is saved — pay from My cake orders.'
              : 'Payment did not go through. Your order is saved — pay from My cake orders.',
          )
        } finally {
          setPaying(false)
        }
      } else {
        toast.success('Cake order sent! The shop will reply soon.')
      }
      // Straight to the Cakes tab of Orders, where this order now sits on top.
      navigate(ROUTES.cakeOrders, { replace: true })
    },
    onError: (e) =>
      toast.error(e instanceof ApiError ? e.message : 'Could not send. Please try again.'),
  })
  const busy = send.isPending || paying

  function problem(at: number): string | null {
    if (at === 2 && (!flavour || !weight)) return 'Pick a flavour and size'
    if (at === 3 && isPhotoStyle && printPhoto.length === 0)
      return 'Add the photo to print on the cake'
    if (at === 3 && s && message.length > s.messageMax)
      return `Keep the message to ${s.messageMax} letters`
    if (at === 4 && (!date || !slot)) return 'Pick a day and a time'
    if (at === 4 && fulfilment !== 'pickup' && address.trim().length < 8)
      return 'Add the full delivery address'
    if (at === 5 && (name.trim().length < 2 || phone.replace(/\D/g, '').length < 10))
      return 'Enter your name and a 10-digit mobile number'
    return null
  }

  function quickProblem(): string | null {
    if (photos.length === 0 && note.trim().length < 3)
      return 'Add a photo of the cake or write what you want'
    if (!date || !slot) return 'Pick a day and a time'
    if (fulfilment !== 'pickup' && address.trim().length < 8) return 'Add the full delivery address'
    if (name.trim().length < 2 || phone.replace(/\D/g, '').length < 10)
      return 'Enter your name and a 10-digit mobile number'
    return null
  }

  function sendQuick() {
    const p = quickProblem()
    if (p) {
      // Open the part that still needs something.
      setFold(
        p.startsWith('Pick a day') || p.startsWith('Add the full')
          ? 'when'
          : p.startsWith('Enter your name')
            ? 'you'
            : 'note',
      )
      return toast.error(p)
    }
    if (!isAuthenticated) return setSignIn(true)
    send.mutate()
  }

  function next() {
    const p = problem(step)
    if (p) return toast.error(p)
    if (step < 5) {
      go('design', step + 1)
      window.scrollTo({ top: 0, behavior: 'smooth' })
      return
    }
    for (let i = 2; i <= 5; i++) {
      const q = problem(i)
      if (q) {
        if (i < step) navigate(i - step)
        return toast.error(q)
      }
    }
    if (!isAuthenticated) return setSignIn(true)
    send.mutate()
  }

  if (page.isLoading) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background">
        <Loader2 className="size-8 animate-spin text-pink-600" />
      </div>
    )
  }
  if (!page.data?.open || !s) {
    return (
      <div className="grid min-h-dvh place-items-center bg-background p-6 text-center">
        <div>
          <p className="text-5xl">🎂</p>
          <h1 className="mt-3 text-xl font-bold">Custom cakes aren’t open here right now</h1>
          <p className="mt-1 text-text-secondary">Call the shop to order a cake.</p>
          <Link
            to={ROUTES.businessProfile(slug)}
            className="mt-5 inline-flex rounded-full bg-pink-700 px-5 py-2.5 font-semibold text-white"
          >
            Back to shop
          </Link>
        </div>
      </div>
    )
  }

  const whenCards = (
    <>
      <Card title="Pickup or delivery">
        <div className="grid grid-cols-3 gap-2">
          {(
            [
              ['pickup', 'Pickup', s.pickup, 'Free'],
              ['delivery', 'Delivery', s.delivery, `+${inr(s.deliveryFee)}`],
              ['midnight', 'Midnight', s.midnight, `+${inr(s.midnightFee)}`],
            ] as const
          )
            .filter(([, , on]) => on)
            .map(([v, label, , fee]) => (
              <button
                key={v}
                type="button"
                onClick={() => setFulfilment(v)}
                className={`rounded-2xl p-3 text-center transition ${fulfilment === v ? 'bg-pink-700 text-white' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
              >
                <span className="block font-bold">{label}</span>
                <span
                  className={`text-small ${fulfilment === v ? 'text-white/85' : 'text-text-secondary'}`}
                >
                  {fee}
                </span>
              </button>
            ))}
        </div>
        {fulfilment !== 'pickup' && (
          <textarea
            value={address}
            onChange={(e) => setAddress(e.target.value.slice(0, 400))}
            rows={2}
            placeholder="House no., street, area, landmark"
            className="mt-3 w-full rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-pink-500"
          />
        )}
      </Card>
      <Card title="Which day?" hint={`This cake needs about ${leadHours} hours to make.`}>
        <div className="-mx-4 flex gap-2 overflow-x-auto px-4 pb-1 [scrollbar-width:none]">
          {days.map((d) => {
            const dt = new Date(`${d.date}T00:00:00`)
            const on = d.date === date
            return (
              <button
                key={d.date}
                type="button"
                disabled={!d.possible}
                onClick={() => {
                  setDate(d.date)
                  setSlot(null)
                }}
                className={`flex w-16 shrink-0 flex-col items-center rounded-2xl py-2 transition disabled:opacity-40 ${on ? 'bg-pink-700 text-white shadow-lg' : 'bg-white ring-1 ring-pink-200'}`}
              >
                <span className="text-[11px] font-semibold uppercase opacity-80">
                  {d.date === ymd(new Date())
                    ? 'Today'
                    : dt.toLocaleDateString('en-IN', { weekday: 'short' })}
                </span>
                <span className="text-xl font-extrabold">{dt.getDate()}</span>
                <span className="text-[10px] font-semibold">
                  {d.state === 'full'
                    ? 'Full'
                    : d.state === 'closed'
                      ? 'Closed'
                      : dt.toLocaleDateString('en-IN', { month: 'short' })}
                </span>
              </button>
            )
          })}
        </div>
      </Card>
      {date && (
        <Card title={fulfilment === 'pickup' ? 'Pickup time' : 'Delivery time'}>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {slotsFor(date).map(({ slot: sl, ok }) => (
              <button
                key={sl}
                type="button"
                disabled={!ok}
                onClick={() => setSlot(sl)}
                className={`rounded-2xl px-3 py-3 font-bold transition disabled:opacity-35 ${slot === sl ? 'bg-pink-700 text-white' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
              >
                {slotLabel(sl)}
              </button>
            ))}
          </div>
        </Card>
      )}
    </>
  )

  const detailsCard = (
    <Card title="Your details">
      <div className="grid gap-2 sm:grid-cols-2">
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Your name"
          className="rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-pink-500"
        />
        <input
          value={phone}
          onChange={(e) => setPhone(e.target.value)}
          inputMode="tel"
          placeholder="Mobile number"
          className="rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-pink-500"
        />
      </div>
    </Card>
  )

  const signInDialog = (
    <SignInDialog
      open={signIn}
      onOpenChange={setSignIn}
      reason="Sign in to send your cake order — it takes a few seconds."
      onSignedIn={() => setSignIn(false)}
    />
  )

  if (mode !== 'design') {
    const quick = mode === 'quick'
    return (
      <div className="min-h-dvh bg-gradient-to-b from-pink-100 via-background to-background pb-[calc(9rem+env(safe-area-inset-bottom))]">
        <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur-xl">
          <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
            <button
              type="button"
              onClick={back}
              className="grid size-11 place-items-center rounded-full hover:bg-black/5"
              aria-label="Back"
            >
              <ArrowLeft className="size-5" />
            </button>
            <div className="min-w-0 flex-1">
              <p className="truncate text-small text-text-secondary">
                Custom cake · {page.data.business.name}
              </p>
              <h1 className="truncate font-heading text-lg font-extrabold">
                {quick ? 'Photo + note' : 'Order a cake'}
              </h1>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
          {!quick ? (
            <>
              <button
                type="button"
                onClick={() => go('quick')}
                className="flex w-full items-center gap-4 rounded-3xl bg-gradient-to-br from-pink-600 to-fuchsia-600 p-5 text-left text-white shadow-lg shadow-pink-500/25 transition hover:scale-[1.01]"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-white/20">
                  <Camera className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-xl font-extrabold">
                    Send a photo, write a note
                  </span>
                  <span className="block text-white/90">
                    Quickest. Show the cake you want — the shop sends you the price.
                  </span>
                </span>
                <ChevronRight className="size-6 shrink-0" />
              </button>
              <button
                type="button"
                onClick={() => go('design')}
                className="flex w-full items-center gap-4 rounded-3xl bg-white p-5 text-left shadow-sm ring-1 ring-black/5 transition hover:scale-[1.01]"
              >
                <span className="grid size-14 shrink-0 place-items-center rounded-2xl bg-pink-100 text-pink-700">
                  <Sparkles className="size-7" />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-heading text-xl font-extrabold">
                    Design it step by step
                  </span>
                  <span className="block text-text-secondary">
                    Pick the design, flavour, size and message — see the price as you go.
                  </span>
                </span>
                <ChevronRight className="size-6 shrink-0 text-text-muted" />
              </button>
            </>
          ) : (
            <>
              <Card
                title="Photos of the cake you want"
                hint="Up to 3 — a screenshot from Instagram works too."
              >
                <PhotoSlots files={photos} onChange={setPhotos} max={3} />
              </Card>
              {/* The rest folds away: one open at a time keeps the page short. */}
              <Fold
                title="Tell the shop"
                summary={note.trim() ? note.trim() : 'Flavour, size, colours, what to write'}
                done={note.trim().length >= 3}
                open={fold === 'note'}
                onToggle={() => setFold(fold === 'note' ? null : 'note')}
              >
                <textarea
                  value={note}
                  onChange={(e) => setNote(e.target.value.slice(0, 1000))}
                  rows={3}
                  placeholder="Chocolate, 1 kg, pink and white, “Happy Birthday Riya”"
                  className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-pink-500"
                />
              </Fold>
              <Fold
                title="How many people?"
                summary={[people ? `${people} people` : 'Optional', eggless ? 'eggless' : null]
                  .filter(Boolean)
                  .join(' · ')}
                done={!!people}
                open={fold === 'size'}
                onToggle={() => setFold(fold === 'size' ? null : 'size')}
              >
                <Chips
                  options={PEOPLE.map((n) => ({ value: String(n), label: `${n}` }))}
                  value={people ? String(people) : null}
                  onChange={(v) => setPeople(v ? Number(v) : null)}
                />
                {s.eggless && (
                  <label className="mt-3 flex min-h-11 items-center gap-3 font-semibold">
                    <input
                      type="checkbox"
                      checked={eggless}
                      onChange={(e) => setEggless(e.target.checked)}
                      className="size-5 accent-pink-700"
                    />{' '}
                    Eggless
                  </label>
                )}
              </Fold>
              <Fold
                title="Day, time and pickup or delivery"
                summary={
                  date && slot
                    ? `${new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })} · ${slot.replace('-', ' – ')} · ${fulfilment === 'pickup' ? 'pickup' : 'delivery'}`
                    : 'Pick a day and a time'
                }
                done={!!date && !!slot && (fulfilment === 'pickup' || address.trim().length >= 8)}
                open={fold === 'when'}
                onToggle={() => setFold(fold === 'when' ? null : 'when')}
              >
                <div className="space-y-4">{whenCards}</div>
              </Fold>
              <Fold
                title="Your name and mobile"
                summary={name.trim() ? `${name.trim()} · ${phone}` : 'So the shop can reach you'}
                done={name.trim().length >= 2 && phone.replace(/\D/g, '').length >= 10}
                open={fold === 'you'}
                onToggle={() => setFold(fold === 'you' ? null : 'you')}
              >
                {detailsCard}
              </Fold>
              <p className="rounded-2xl bg-amber-50 p-3 text-caption text-amber-900">
                The shop looks at your photo and note, then sends the price.{' '}
                {s.advanceMode !== 'none'
                  ? `You pay ${s.advanceMode === 'full' ? 'the full amount' : 'an advance'} only after you agree.`
                  : 'You pay when you get the cake.'}
              </p>
            </>
          )}
        </main>

        {quick && (
          <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
            <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
              <button
                type="button"
                onClick={sendQuick}
                disabled={send.isPending}
                className="inline-flex min-h-12 flex-1 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-pink-700 to-fuchsia-600 px-6 font-bold text-white shadow-lg shadow-pink-500/30 disabled:opacity-60"
              >
                {send.isPending && <Loader2 className="size-4 animate-spin" />} Send to shop
              </button>
            </div>
          </div>
        )}
        {signInDialog}
      </div>
    )
  }

  const occasionDesigns =
    occasion && !showAll
      ? designs.filter(
          (d) =>
            d.occasions.includes(occasion) ||
            (occasion === 'kids' && d.occasions.includes('birthday')),
        )
      : designs
  const shown = (occasionDesigns.length ? occasionDesigns : designs).filter(
    (d) =>
      !forWhom ||
      showAll ||
      d.forWhom.length === 0 ||
      d.forWhom.includes(forWhom) ||
      d.forWhom.includes('anyone'),
  )
  const total = priced?.total ?? 0
  const advance = advanceFor(s, total)
  // The shop prices from its own list and takes the advance online: pay now.
  const payNow = !quote && !!page.data?.payNow && advance > 0

  return (
    <div className="min-h-dvh bg-gradient-to-b from-pink-100 via-background to-background pb-[calc(9rem+env(safe-area-inset-bottom))]">
      <header className="sticky top-0 z-30 border-b border-black/5 bg-white/90 backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-3 px-4 py-3">
          <button
            type="button"
            onClick={back}
            className="grid size-11 place-items-center rounded-full hover:bg-black/5"
            aria-label="Back"
          >
            <ArrowLeft className="size-5" />
          </button>
          <div className="min-w-0 flex-1">
            <p className="truncate text-small text-text-secondary">
              Custom cake · {page.data.business.name}
            </p>
            <h1 className="truncate font-heading text-lg font-extrabold">{STEPS[step]}</h1>
          </div>
          <span className="text-caption font-semibold text-text-secondary">{step + 1}/6</span>
        </div>
        <div className="mx-auto flex max-w-3xl gap-1 px-4 pb-2">
          {STEPS.map((t, i) => (
            <button
              key={t}
              type="button"
              aria-label={`Go to ${t}`}
              onClick={() => i < step && navigate(i - step)}
              className={`h-1.5 flex-1 rounded-full transition ${i <= step ? 'bg-gradient-to-r from-pink-600 to-fuchsia-500' : 'bg-black/10'}`}
            />
          ))}
        </div>
      </header>

      <main className="mx-auto max-w-3xl space-y-4 px-4 pt-4">
        <AnimatePresence mode="wait">
          <motion.div
            key={step}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -8 }}
            transition={{ duration: 0.18 }}
            className="space-y-4"
          >
            {step === 0 && (
              <>
                <Card
                  title="What’s the cake for?"
                  hint="Optional — it helps the shop and shows matching designs."
                >
                  <div className="grid grid-cols-4 gap-2 sm:grid-cols-7">
                    {CAKE_OCCASIONS.map((o) => (
                      <button
                        key={o.value}
                        type="button"
                        onClick={() => setOccasion(occasion === o.value ? null : o.value)}
                        className={`flex flex-col items-center gap-1 rounded-2xl p-2 text-small font-semibold transition ${occasion === o.value ? 'bg-pink-200 ring-2 ring-pink-600' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
                      >
                        <span className="text-2xl" aria-hidden>
                          {o.emoji}
                        </span>
                        {o.label}
                      </button>
                    ))}
                  </div>
                </Card>
                <Card title="Who is it for?" hint="Optional">
                  <Chips
                    options={CAKE_FOR_WHOM.map((f) => ({ value: f.value, label: f.label }))}
                    value={forWhom}
                    onChange={(v) => setForWhom(v as CakeForWhom | null)}
                  />
                  <div className="mt-3 flex items-center justify-between rounded-2xl bg-pink-100 p-3">
                    <span className="font-semibold">
                      Age they’re turning{' '}
                      <span className="font-normal text-text-secondary">(optional)</span>
                    </span>
                    <input
                      type="number"
                      inputMode="numeric"
                      min={1}
                      max={120}
                      value={age ?? ''}
                      onChange={(e) =>
                        setAge(
                          e.target.value
                            ? Math.max(1, Math.min(120, Number(e.target.value)))
                            : null,
                        )
                      }
                      placeholder="—"
                      aria-label="Age"
                      className="w-20 rounded-xl border border-black/10 bg-white px-3 py-2 text-center text-lg font-extrabold outline-none focus:border-pink-500"
                    />
                  </div>
                </Card>
              </>
            )}

            {step === 1 && (
              <Card
                title="Pick a design"
                hint="Or send photos of the cake you want — the shop will tell you the price."
              >
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => pickDesign(null)}
                    className={`flex flex-col overflow-hidden rounded-2xl text-left ring-1 transition ${designId === null ? 'ring-2 ring-pink-600' : 'ring-black/10'}`}
                  >
                    <div className="aspect-square bg-pink-100 p-3">
                      <CakeArt
                        flavour={flavour}
                        style={style}
                        shape={shape}
                        className="size-full"
                      />
                    </div>
                    <span className="p-2 text-caption font-bold">
                      Custom cake
                      <span className="block font-normal text-text-secondary">
                        You choose flavour, size and style
                      </span>
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => setDesignId('own')}
                    className={`flex flex-col overflow-hidden rounded-2xl text-left ring-1 transition ${designId === 'own' ? 'ring-2 ring-pink-600' : 'ring-black/10'}`}
                  >
                    <div className="grid aspect-square place-items-center bg-gradient-to-br from-pink-100 to-amber-50 text-5xl">
                      📷
                    </div>
                    <span className="p-2 text-caption font-bold">
                      My own design
                      <span className="block font-normal text-text-secondary">
                        Send up to 3 photos
                      </span>
                    </span>
                  </button>
                  {shown.map((d) => (
                    <button
                      key={d.id}
                      type="button"
                      onClick={() => openDesign(d.id)}
                      className={`relative flex flex-col overflow-hidden rounded-2xl text-left ring-1 transition ${designId === d.id ? 'ring-2 ring-pink-600' : 'ring-black/10'}`}
                    >
                      <CakeImg
                        src={d.thumbUrl ?? ''}
                        alt={d.name}
                        loading="lazy"
                        className="aspect-square w-full object-cover"
                      />
                      {designId === d.id && (
                        <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-pink-600 text-white">
                          <Check className="size-4" />
                        </span>
                      )}
                      <span className="p-2 text-caption font-bold">
                        {d.name}
                        <span className="block font-semibold text-pink-700">View details</span>
                      </span>
                    </button>
                  ))}
                </div>
                {(occasion || forWhom) && designs.length > shown.length && (
                  <button
                    type="button"
                    onClick={() => setShowAll(true)}
                    className="mt-3 text-caption font-semibold text-pink-700 underline"
                  >
                    Show all {designs.length} designs
                  </button>
                )}
                {designId === 'own' && (
                  <div className="mt-4 rounded-2xl bg-pink-100 p-3">
                    <p className="mb-2 text-caption font-semibold">Photos of the cake you want</p>
                    <PhotoSlots files={photos} onChange={setPhotos} max={3} />
                    <p className="mt-2 text-small text-text-secondary">
                      Photos are cropped and made small so they send fast.
                    </p>
                  </div>
                )}
              </Card>
            )}

            {step === 2 && (
              <>
                <Card title="Flavour">
                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {s.flavours.map((f) => (
                      <button
                        key={f.name}
                        type="button"
                        onClick={() => setFlavour(f.name)}
                        className={`rounded-2xl p-3 text-left transition ${flavour === f.name ? 'bg-pink-200 ring-2 ring-pink-600' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
                      >
                        <span className="block font-bold">{f.name}</span>
                        <span className="text-small text-text-secondary">{inr(f.price)}/kg</span>
                      </button>
                    ))}
                  </div>
                </Card>
                <Card title="Size">
                  <div className="flex flex-wrap gap-2">
                    {s.weights.map((w) => {
                      const tooSmall = !!design && w < design.minWeight
                      return (
                        <button
                          key={w}
                          type="button"
                          disabled={tooSmall}
                          onClick={() => setWeight(w)}
                          className={`min-w-20 rounded-2xl px-3 py-2 text-center transition disabled:opacity-35 ${weight === w ? 'bg-pink-700 text-white' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
                        >
                          <span className="block font-extrabold">{kg(w)}</span>
                          <span
                            className={`text-[11px] ${weight === w ? 'text-white/85' : 'text-text-secondary'}`}
                          >
                            {serves(w)}
                          </span>
                        </button>
                      )
                    })}
                  </div>
                  {s.eggless && (
                    <label className="mt-3 flex cursor-pointer items-center justify-between rounded-2xl bg-pink-100 p-3">
                      <span className="font-semibold">
                        Eggless{' '}
                        {s.egglessExtra > 0 && (
                          <span className="font-normal text-text-secondary">
                            +{inr(s.egglessExtra)}/kg
                          </span>
                        )}
                      </span>
                      <input
                        type="checkbox"
                        checked={eggless}
                        onChange={(e) => setEggless(e.target.checked)}
                        className="size-5 accent-pink-600"
                      />
                    </label>
                  )}
                </Card>
                {s.styles.length > 0 && (
                  <Card title="Style">
                    <div className="grid grid-cols-2 gap-2">
                      {s.styles.map((x) => (
                        <button
                          key={x.name}
                          type="button"
                          onClick={() => setStyle(x.name)}
                          className={`rounded-2xl p-3 text-left transition ${style === x.name ? 'bg-pink-200 ring-2 ring-pink-600' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
                        >
                          <span className="block font-bold">{x.name}</span>
                          <span className="text-small text-text-secondary">
                            {x.price > 0 ? `+${inr(x.price)}${x.perKg ? '/kg' : ''}` : 'Included'}
                            {x.slow ? ` · needs ${s.slowLeadHours} h` : ''}
                          </span>
                        </button>
                      ))}
                    </div>
                  </Card>
                )}
                {s.shapes.length > 0 && (
                  <Card title="Shape">
                    <Chips
                      options={s.shapes.map((x) => ({
                        value: x.name,
                        label: x.price > 0 ? `${x.name} +${inr(x.price)}` : x.name,
                      }))}
                      value={shape}
                      onChange={(v) => setShape(v ?? s.shapes[0]?.name ?? null)}
                    />
                  </Card>
                )}
              </>
            )}

            {step === 3 && (
              <>
                <Card title="Message on the cake" hint="Optional">
                  <input
                    value={message}
                    onChange={(e) => setMessage(e.target.value.slice(0, s.messageMax))}
                    placeholder="Happy Birthday Riya"
                    className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 text-lg font-semibold outline-none focus:border-pink-500"
                  />
                  <p className="mt-1 text-right text-small text-text-secondary">
                    {message.length}/{s.messageMax}
                  </p>
                </Card>
                {isPhotoStyle && (
                  <Card
                    title="Photo to print on the cake"
                    hint="Needed for a photo cake. A clear, bright photo prints best."
                  >
                    <PhotoSlots
                      files={printPhoto}
                      onChange={setPrintPhoto}
                      max={1}
                      label="Add photo"
                      maxDimension={1600}
                    />
                  </Card>
                )}
                {s.extras.length > 0 && (
                  <Card title="Add extras" hint="Optional">
                    <div className="space-y-2">
                      {s.extras.map((x) => (
                        <div
                          key={x.name}
                          className="flex items-center justify-between rounded-2xl bg-pink-100 p-3"
                        >
                          <span className="font-semibold">
                            {x.name}{' '}
                            <span className="font-normal text-text-secondary">{inr(x.price)}</span>
                          </span>
                          <Stepper
                            value={extras[x.name] ?? 0}
                            onChange={(v) => setExtras({ ...extras, [x.name]: v ?? 0 })}
                            min={0}
                            max={10}
                          />
                        </div>
                      ))}
                    </div>
                  </Card>
                )}
                <Card title="Note for the baker" hint="Optional — colours, less sweet, allergies…">
                  <textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value.slice(0, 1000))}
                    rows={3}
                    placeholder="Pink and purple like the photo. Less sweet please."
                    className="w-full rounded-2xl border border-black/10 bg-white px-4 py-3 outline-none focus:border-pink-500"
                  />
                </Card>
              </>
            )}

            {step === 4 && whenCards}

            {step === 5 && (
              <>
                <Card title="Your cake">
                  <dl className="space-y-1.5 text-body">
                    {occasion && (
                      <Row
                        k="For"
                        v={[
                          CAKE_OCCASIONS.find((o) => o.value === occasion)?.label,
                          forWhom && CAKE_FOR_WHOM.find((f) => f.value === forWhom)?.label,
                          age && `turning ${age}`,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      />
                    )}
                    <Row
                      k="Design"
                      v={
                        design?.name ??
                        (designId === 'own'
                          ? `My own (${photos.length} photo${photos.length === 1 ? '' : 's'})`
                          : 'Simple cake')
                      }
                    />
                    <Row
                      k="Cake"
                      v={[weight && kg(weight), flavour, eggless && 'Eggless']
                        .filter(Boolean)
                        .join(' · ')}
                    />
                    <Row k="Style" v={[style, shape].filter(Boolean).join(' · ')} />
                    {message && <Row k="Message" v={`“${message}”`} />}
                    <Row
                      k={fulfilment === 'pickup' ? 'Pickup' : 'Delivery'}
                      v={
                        date && slot
                          ? `${new Date(`${date}T00:00:00`).toLocaleDateString('en-IN', { weekday: 'short', day: 'numeric', month: 'short' })}, ${slotLabel(slot)}`
                          : '—'
                      }
                    />
                  </dl>
                </Card>
                <Card title={quote ? 'Price (about)' : 'Price'}>
                  <div className="space-y-1">
                    {priced?.lines.map((l) => (
                      <div key={l.label} className="flex justify-between text-body">
                        <span className="text-text-secondary">{l.label}</span>
                        <span>{inr(l.amount)}</span>
                      </div>
                    ))}
                    <div className="flex justify-between border-t border-black/10 pt-2 text-lg font-extrabold">
                      <span>Total</span>
                      <span>{inr(total)}</span>
                    </div>
                  </div>
                  <p className="mt-3 rounded-2xl bg-amber-50 p-3 text-caption text-amber-900">
                    {payNow
                      ? `Pay ${s.advanceMode === 'full' ? 'the full amount' : `a ${inr(advance)} advance`} now to book your cake. You and the shop both get the order on WhatsApp.`
                      : quote
                      ? 'The shop will look at your photos and confirm the final price. '
                      : 'The shop checks your order and accepts it. '}
                    {payNow ? '' : advance > 0
                      ? `Then pay ${s.advanceMode === 'full' ? 'the full amount' : `a ${inr(advance)} advance`} to book your cake${page.data.onlineAdvance ? ' (online or at the shop)' : ' at the shop or by UPI'}.`
                      : 'You pay when you get the cake.'}
                    {s.cancelHours > 0 && ` Free cancellation until ${s.cancelHours} h before.`}
                  </p>
                </Card>
                {detailsCard}
              </>
            )}
          </motion.div>
        </AnimatePresence>
      </main>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-black/5 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl">
        <div className="mx-auto flex max-w-3xl items-center gap-2 px-3 py-3 sm:gap-3 sm:px-4">
          {/* The price shows once the flavour and size are being chosen. */}
          {step >= 2 && flavour && weight && (
            <div className="min-w-0 flex-1">
              <p className="text-small text-text-secondary">{quote ? 'About' : 'Total'}</p>
              <p className="text-lg font-extrabold leading-tight">{inr(total)}</p>
            </div>
          )}
          {step === 5 ? (
            <Link
              to={ROUTES.home}
              className="hidden min-h-12 shrink-0 items-center rounded-full px-3 text-caption font-bold text-foreground ring-1 ring-pink-300 hover:bg-pink-50 sm:inline-flex"
            >
              Back to home
            </Link>
          ) : (
            (step === 0 || step === 1 || step === 3) && (
              <button
                type="button"
                onClick={() => go('design', step + 1)}
                className="ml-auto min-h-11 rounded-full px-3 text-caption font-semibold text-text-secondary hover:bg-black/5"
              >
                Skip
              </button>
            )
          )}
          <button
            type="button"
            onClick={next}
            disabled={busy}
            className={`inline-flex min-h-12 shrink-0 items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-pink-700 to-fuchsia-600 px-5 font-bold text-white shadow-lg shadow-pink-500/30 disabled:opacity-60 ${step >= 2 ? '' : 'ml-auto flex-1 sm:flex-none'}`}
          >
            {busy && <Loader2 className="size-4 animate-spin" />}
            {step === 5 ? (payNow ? `Pay ${inr(advance)} now` : 'Send to shop') : 'Next'}
            {step < 5 && <ChevronRight className="size-4" />}
          </button>
        </div>
      </div>

      {viewing && (() => {
        const d = designs.find((x) => x.id === viewing)
        if (!d) return null
        const occ = CAKE_OCCASIONS.filter((o) => d.occasions.includes(o.value))
        const who = CAKE_FOR_WHOM.filter((f) => d.forWhom.includes(f.value) && f.value !== 'anyone')
        const rows: [string, string][] = [
          ['Good for', occ.map((o) => `${o.emoji} ${o.label}`).join(', ') || 'Any occasion'],
          ['Made for', who.map((f) => f.label).join(', ') || 'Anyone'],
          ['Smallest size', `${kg(d.minWeight)} · serves ${serves(d.minWeight)}`],
          ['Style', d.style ?? 'You choose'],
          ['Shape', d.shape ?? 'You choose'],
          ['Flavour', 'You choose next'],
        ]
        return (
          <div className="fixed inset-0 z-50 flex flex-col bg-white" role="dialog" aria-modal="true" aria-label={d.name}>
            <div className="flex items-center gap-3 border-b border-black/5 px-4 py-3">
              <button type="button" onClick={back} className="grid size-11 place-items-center rounded-full hover:bg-black/5" aria-label="Back">
                <ArrowLeft className="size-5" />
              </button>
              <h2 className="min-w-0 flex-1 truncate font-heading text-lg font-extrabold">{d.name}</h2>
            </div>
            <div className="flex-1 overflow-y-auto">
              <div className="mx-auto max-w-3xl">
                <CakeImg src={d.imageUrl ?? d.thumbUrl ?? ''} alt={d.name} className="aspect-square max-h-[60dvh] w-full bg-pink-100 object-contain" />
                <dl className="divide-y divide-pink-100 px-4 py-2">
                  {rows.map(([k, v]) => (
                    <div key={k} className="flex justify-between gap-4 py-3">
                      <dt className="text-text-secondary">{k}</dt>
                      <dd className="text-right font-semibold">{v}</dd>
                    </div>
                  ))}
                </dl>
                <p className="mx-4 mb-4 rounded-2xl bg-pink-100 p-3 text-caption text-pink-950">
                  After you select it, you pick the flavour, size, message and day.
                </p>
              </div>
            </div>
            <div className="border-t border-black/5 bg-white px-4 py-3">
              <div className="mx-auto flex max-w-3xl gap-3">
                <button type="button" onClick={back} className="min-h-12 flex-1 rounded-full font-bold ring-1 ring-pink-300 hover:bg-pink-50">
                  Back
                </button>
                <button
                  type="button"
                  onClick={() => {
                    pickDesign(d)
                    back()
                  }}
                  className="inline-flex min-h-12 flex-[2] items-center justify-center gap-1.5 rounded-full bg-gradient-to-r from-pink-700 to-fuchsia-600 font-bold text-white shadow-lg shadow-pink-500/30"
                >
                  <Check className="size-4" /> {designId === d.id ? 'Selected' : 'Select this design'}
                </button>
              </div>
            </div>
          </div>
        )
      })()}

      {signInDialog}
    </div>
  )
}

/** A folded part of the photo order: title, a one-line summary, open to change. */
function Fold({
  title,
  summary,
  done,
  open,
  onToggle,
  children,
}: {
  title: string
  summary: string
  done: boolean
  open: boolean
  onToggle: () => void
  children: React.ReactNode
}) {
  return (
    <section className="rounded-3xl bg-white shadow-sm ring-1 ring-black/5">
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex min-h-16 w-full items-center gap-3 px-4 py-3 text-left"
      >
        <span
          className={`grid size-7 shrink-0 place-items-center rounded-full text-small font-bold ${done ? 'bg-emerald-600 text-white' : 'bg-pink-100 text-pink-800'}`}
        >
          {done ? <Check className="size-4" /> : '•'}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-heading font-extrabold">{title}</span>
          {!open && (
            <span className="block truncate text-caption text-text-secondary">{summary}</span>
          )}
        </span>
        <ChevronDown
          className={`size-5 shrink-0 text-text-muted transition-transform ${open ? 'rotate-180' : ''}`}
        />
      </button>
      {open && <div className="px-4 pb-4">{children}</div>}
    </section>
  )
}

function Card({
  title,
  hint,
  children,
}: {
  title: string
  hint?: string
  children: React.ReactNode
}) {
  return (
    <section className="rounded-3xl bg-white p-4 shadow-sm ring-1 ring-black/5">
      <h2 className="font-heading text-lg font-extrabold">{title}</h2>
      {hint && <p className="mb-3 text-caption text-text-secondary">{hint}</p>}
      <div className={hint ? '' : 'mt-3'}>{children}</div>
    </section>
  )
}

function Chips({
  options,
  value,
  onChange,
}: {
  options: { value: string; label: string }[]
  value: string | null
  onChange: (v: string | null) => void
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => (
        <button
          key={o.value}
          type="button"
          onClick={() => onChange(value === o.value ? null : o.value)}
          className={`min-h-11 rounded-full px-4 text-caption font-semibold transition ${value === o.value ? 'bg-pink-700 text-white' : 'bg-white ring-1 ring-pink-200 hover:ring-pink-400'}`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function Stepper({
  value,
  onChange,
  min,
  max,
  empty,
}: {
  value: number | null
  onChange: (v: number | null) => void
  min: number
  max: number
  empty?: string
}) {
  const v = value ?? 0
  return (
    <div className="flex items-center gap-2">
      <button
        type="button"
        aria-label="Less"
        onClick={() => onChange(v - 1 < min ? (empty ? null : min) : v - 1)}
        className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-black/10"
      >
        <Minus className="size-4" />
      </button>
      <span className="w-8 text-center text-lg font-extrabold tabular-nums">
        {value === null && empty ? empty : v}
      </span>
      <button
        type="button"
        aria-label="More"
        onClick={() => onChange(Math.min(max, value === null ? Math.max(min, 1) : v + 1))}
        className="grid size-10 place-items-center rounded-full bg-white ring-1 ring-black/10"
      >
        <Plus className="size-4" />
      </button>
    </div>
  )
}

function Row({ k, v }: { k: string; v: string | false | null | undefined }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-text-secondary">{k}</dt>
      <dd className="text-right font-semibold">{v || '—'}</dd>
    </div>
  )
}
