import { useEffect, useMemo, useRef, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Armchair, Banknote, Bluetooth, ChefHat, ClipboardList, MessageSquareText, Minus, Plus, Printer, QrCode, Search, Settings2, ShoppingCart, Smartphone, Split, Ticket, Trash2, Volume2, VolumeX, X } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { getPosSound, setPosSound, usePosSound } from '@/features/owner/orderSound'
import { armBeep, tick } from '@/utils/beep'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Badge } from '@/components/ui/badge'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useProducts } from '@/features/owner/hooks/useProducts'
import { useCombos } from '@/features/owner/hooks/useCombos'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { useOwnerOrders } from '@/features/owner/hooks/useOrders'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import type { Product } from '@/features/owner/productTypes'
import type { Order, PaymentInput, PaymentMethodKey } from '@/features/owner/orderTypes'
import { PaymentDialog } from '@/features/pos/PaymentDialog'
import { apiClient } from '@/services/apiClient'
import { SendPayMessageButton } from '@/features/owner/components/SendPayMessageButton'
import { usePayMessage } from '@/features/owner/payMessage'
import {
  bluetoothSupported,
  connectBluetoothPrinter,
  connectedPrinterName,
  loadPrinter,
  orderPages,
  printPages,
  savePrinter,
  type PrinterSettings,
} from '@/features/pos/printing'
import {
  getBillingSettings,
  qrSvg,
  saveUpiSettings,
  UPI_ID_PATTERN,
  upiPayee,
  upiPayLink,
  type BillingSettings,
  type UpiPayee,
} from '@/features/pos/upi'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'

interface Line {
  /** This line on screen (stays put while its note is typed). */
  uid: string
  /** The dish and its picks: a tap on the same dish adds to its plain line. */
  key: string
  type: 'product' | 'combo'
  id: string
  name: string
  unitPrice: number
  imageUrl: string | null
  variant?: string
  addons?: string[]
  quantity: number
  /** The kitchen's note on this dish ("less spicy", "Jain"). */
  note?: string
}

/** Notes cashiers reach for most, one tap each. */
const QUICK_NOTES = ['Less spicy', 'Extra spicy', 'No onion, no garlic', 'Jain', 'Less oil', 'Parcel']

interface QuoteCoupon {
  code: string
  title: string | null
  label: string
  personal: boolean
  minBill: number | null
  minBillMet: boolean
  saves: number
}

interface Quote {
  subtotal: number
  billDiscount: number
  couponDiscount: number
  couponError: string | null
  deliveryFee: number
  total: number
  coupons: QuoteCoupon[]
  customer: { name: string } | null
}

/** A table and what is on it right now (business/tables/live). */
interface LiveTable {
  id: string
  label: string
  capacity: number | null
  sortOrder: number
  status: 'active' | 'inactive'
  areaId: string | null
  live: {
    state: 'free' | 'busy' | 'booked' | 'off'
    token?: string
    amount?: number
    name?: string
    guests?: number
    time?: string
  }
}

interface LiveTables {
  areas: { id: string; name: string; kind: string }[]
  tables: LiveTable[]
}

const SERVICE_LABELS: Record<string, string> = { pickup: 'Pickup', takeaway: 'Takeaway', dine_in: 'Dine-in', delivery: 'Delivery' }

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const mobileOk = (s: string) => /^[6-9]\d{9}$/.test(s)

function fail(err: unknown) {
  toast.error(err instanceof ApiError ? err.message : err instanceof Error ? err.message : MESSAGES.errors.generic)
}

/**
 * POS — bill a walk-in customer from the counter: tap items, take the
 * mobile number, apply their coupon, take cash or UPI, then print the bill
 * (and a kitchen ticket) on the shop's receipt printer.
 */
export function PosPage() {
  usePageTitle('POS')
  const qc = useQueryClient()
  const { data: products = [], isLoading } = useProducts()
  const { data: combos = [] } = useCombos()
  const { data: business } = useOwnerBusiness()
  const { data: service } = useQuery({
    queryKey: ['pos-service-settings'],
    queryFn: () =>
      apiClient
        .get<{ modes?: string[]; defaultMode?: string }>('business/service-settings')
        .catch(() => ({ modes: ['pickup'], defaultMode: 'pickup' })),
  })
  const modes = useMemo(() => (service?.modes?.length ? service.modes : ['pickup']), [service])
  // Every new bill starts on the shop's default (Tables & service), the same
  // one customers see first at checkout.
  const defaultMode =
    service?.defaultMode && modes.includes(service.defaultMode)
      ? service.defaultMode
      : modes.includes('pickup')
        ? 'pickup'
        : modes[0]
  const { data: liveTables } = useQuery({
    queryKey: ['pos-tables-live'],
    queryFn: () => apiClient.get<LiveTables>('business/tables/live'),
    enabled: modes.includes('dine_in'),
    // A table frees up when its bill is paid, on this screen or another.
    refetchInterval: 20_000,
  })
  const tables = useMemo(
    () => (liveTables?.tables ?? []).filter((t) => t.status === 'active' && t.live.state !== 'off'),
    [liveTables],
  )

  const [query, setQuery] = useState('')
  const [section, setSection] = useState('All')
  const [cart, setCart] = useState<Line[]>([])
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [mode, setMode] = useState<string>('pickup')
  // Has the cashier picked a mode for this bill? Until then it follows the default.
  const modePicked = useRef(false)
  const [table, setTable] = useState<string | null>(null)
  const [address, setAddress] = useState('')
  const [coupon, setCoupon] = useState<string | null>(null)
  const [quote, setQuote] = useState<Quote | null>(null)
  const [saving, setSaving] = useState(false)
  const [picking, setPicking] = useState<Product | null>(null)
  const [printerOpen, setPrinterOpen] = useState(false)
  const [printer, setPrinter] = useState<PrinterSettings>(loadPrinter)
  const { data: payMsg } = usePayMessage()
  const [cartOpen, setCartOpen] = useState(false)
  const [last, setLast] = useState<Order | null>(null)
  const [upiOpen, setUpiOpen] = useState(false)
  // The cart line whose kitchen note is open for editing.
  const [noteFor, setNoteFor] = useState<string | null>(null)
  const [payOpen, setPayOpen] = useState(false)
  const posSoundOn = usePosSound()
  // The order queue, for the Orders shortcut in the header (same poll as the alerts).
  const { data: activeOrders } = useOwnerOrders('active')
  const waiting = (activeOrders ?? []).filter((o) => o.status === 'placed' && o.source !== 'counter').length
  // The shop's UPI ID, for the pay-by-UPI QR on unpaid bills.
  const { data: billing } = useQuery({
    queryKey: ['pos-billing'],
    queryFn: () => getBillingSettings().catch(() => null),
  })
  const shopName = business?.name ?? 'Bill'
  const payee = upiPayee(billing ?? undefined, shopName)
  const lastDue = last && (last.status === 'placed' || last.status === 'confirmed') && !last.paymentLabel ? (last.amountDue ?? last.total) : 0

  useEffect(() => {
    if (!modePicked.current || !modes.includes(mode)) setMode(defaultMode)
  }, [modes, mode, defaultMode])

  function pickMode(m: string) {
    modePicked.current = true
    setMode(m)
    if (m !== 'dine_in') setTable(null)
  }

  const sellable = products.filter((p) => p.isVisible && p.inStock)
  const liveCombos = combos.filter((c) => c.isVisible && c.isActiveNow)
  const sections = ['All', ...(liveCombos.length ? ['Combos'] : []), ...new Set(sellable.map((p) => p.categoryName ?? 'Other'))]
  const q = query.trim().toLowerCase()
  const shownProducts = section === 'Combos' ? [] : sellable.filter((p) => (section === 'All' || (p.categoryName ?? 'Other') === section) && (!q || p.name.toLowerCase().includes(q)))
  const shownCombos = section === 'All' || section === 'Combos' ? liveCombos.filter((c) => !q || c.name.toLowerCase().includes(q)) : []

  const count = cart.reduce((s, l) => s + l.quantity, 0)
  const localTotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0)

  // The server's price for this cart and customer (coupons, bill discount).
  const seq = useRef(0)
  const cartKey = JSON.stringify(cart.map((l) => [l.key, l.quantity]))
  useEffect(() => {
    if (cart.length === 0) {
      // A price check still on its way must not refill an emptied bill.
      seq.current++
      setQuote(null)
      return
    }
    const n = ++seq.current
    const t = setTimeout(() => {
      apiClient
        .post<Quote>('business/orders/quote', {
          items: cart.map(apiLine),
          serviceType: mode,
          customerPhone: mobileOk(phone) ? phone : undefined,
          couponCode: coupon ?? undefined,
        })
        .then((data) => {
          if (n !== seq.current) return
          if (data.couponError && coupon) {
            toast.error(data.couponError)
            setCoupon(null)
          }
          setQuote(data)
          if (data.customer?.name && !name) setName(data.customer.name)
        })
        .catch(() => n === seq.current && setQuote(null))
    }, 300)
    return () => clearTimeout(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cartKey, mode, phone, coupon])

  function add(line: Omit<Line, 'key' | 'uid' | 'quantity'> & { quantity?: number }) {
    const key = [line.type, line.id, line.variant ?? '', [...(line.addons ?? [])].sort().join(',')].join('|')
    setCart((c) => {
      const found = c.find((l) => l.key === key && !l.note)
      if (found) return c.map((l) => (l.uid === found.uid ? { ...l, quantity: l.quantity + (line.quantity ?? 1) } : l))
      return [...c, { ...line, key, uid: `${key}#${Date.now()}${Math.random().toString(36).slice(2, 6)}`, quantity: line.quantity ?? 1 }]
    })
  }

  /** A noted line stands apart: the next tap on the dish starts a plain one. */
  function setLineNote(uid: string, note: string) {
    const clean = note.replace(/\s+/g, ' ').trimStart().slice(0, 120)
    setCart((c) => c.map((l) => (l.uid === uid ? { ...l, note: clean || undefined } : l)))
  }

  function change(uid: string, by: number) {
    setCart((c) => c.flatMap((l) => (l.uid !== uid ? [l] : l.quantity + by > 0 ? [{ ...l, quantity: l.quantity + by }] : [])))
  }

  function tapProduct(p: Product) {
    if (p.variants.length || p.addons.length) setPicking(p)
    else add({ type: 'product', id: p.id, name: p.name, unitPrice: p.effectivePrice ?? p.sellingPrice, imageUrl: p.imageUrl })
  }

  function reset() {
    setCart([])
    setPhone('')
    setName('')
    setNote('')
    setAddress('')
    setCoupon(null)
    setQuote(null)
    // The next bill starts fresh: default mode, no table.
    modePicked.current = false
    setMode(defaultMode)
    setTable(null)
  }

  async function save(paid: PaymentMethodKey | null, print: boolean | 'kot', payment?: PaymentInput) {
    // The mobile is optional: walk-ins often don't share it. When typed, it must be whole.
    const mobile = payment?.customerPhone || phone
    if (mobile && !mobileOk(mobile)) return toast.error('Check the mobile number (10 digits), or leave it empty.')
    if (mode === 'delivery' && !address.trim()) return toast.error('Add the delivery address.')
    setSaving(true)
    try {
      const order = await apiClient.post<Order>('business/orders', {
        items: cart.map(apiLine),
        serviceType: mode,
        customerPhone: mobile || undefined,
        couponCode: coupon ?? undefined,
        customerName: name.trim() || payment?.customerName || undefined,
        note: note.trim() || undefined,
        serviceAddress: mode === 'delivery' ? address.trim() : undefined,
        table: mode === 'dine_in' && table ? table : undefined,
        paid: paid ?? payment?.paid ?? undefined,
        payments: payment?.payments,
      })
      if (getPosSound()) tick()
      // With "send by itself", the bill goes to the customer's WhatsApp too
      // (a dine-in table gets it at its final bill instead).
      const onWhatsApp = payMsg?.mode === 'auto' && !!mobile && (paid || payment || mode !== 'dine_in')
      toast.success(
        paid || payment ? `Order #${order.token} saved · paid` : `Order #${order.token} sent to the kitchen · pay at the end`,
        onWhatsApp ? 'Bill is going to the customer on WhatsApp.' : undefined,
      )
      setPayOpen(false)
      setLast(order)
      reset()
      setCartOpen(false)
      void qc.invalidateQueries({ queryKey: ['owner'] })
      // Its table is taken from now on; the server's view follows.
      if (mode === 'dine_in' && table) {
        qc.setQueryData<LiveTables>(['pos-tables-live'], (old) =>
          old && {
            ...old,
            tables: old.tables.map((t) =>
              t.id === table ? { ...t, live: { state: 'busy', token: order.token, amount: order.total } } : t,
            ),
          },
        )
      }
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
      // A table that pays at the end needs only the kitchen's ticket now;
      // its bill prints when it pays.
      if (print === 'kot') await doPrint(order, 'kot')
      else if (print || printer.autoPrint) await doPrint(order, 'both')
    } catch (err) {
      fail(err)
    } finally {
      setSaving(false)
    }
  }

  async function doPrint(order: Order, what: 'bill' | 'kot' | 'both') {
    try {
      await printPages(
        orderPages(
          order,
          { name: shopName, address: business?.address, phone: business?.phone, upi: billing?.upiQrOnBill ? payee : null },
          printer,
          what,
        ),
        printer,
      )
    } catch (err) {
      fail(err)
    }
  }

  const coupons = quote?.coupons ?? []
  const total = quote?.total ?? localTotal

  const cartPanel = (
    <div className="flex h-full flex-col gap-3">
      <div className="flex items-center justify-between">
        <p className="text-body font-bold text-foreground">
          Bill ({count} items)
          {mode === 'dine_in' && table && (
            <span className="ml-2 text-caption font-semibold text-primary">
              · Table {tables.find((t) => t.id === table)?.label ?? ''}
            </span>
          )}
        </p>
        {cart.length > 0 && (
          <Button variant="ghost" size="sm" onClick={reset}>
            Clear
          </Button>
        )}
      </div>

      {cart.length === 0 ? (
        <p className="py-6 text-center text-caption text-text-secondary">Tap items to add them to the bill.</p>
      ) : (
        <ul className="max-h-[38vh] space-y-2 overflow-y-auto pr-1 lg:max-h-none lg:flex-none">
          {cart.map((l) => (
            <li key={l.uid} className="flex flex-wrap items-center gap-2">
              <Thumb src={l.imageUrl} />
              <div className="min-w-0 flex-1">
                <p className="truncate text-caption font-semibold text-foreground">{l.name}</p>
                <p className="flex items-center gap-2 text-small text-text-secondary">
                  {money(l.unitPrice * l.quantity)}
                  <button
                    type="button"
                    onClick={() => setNoteFor(noteFor === l.uid ? null : l.uid)}
                    className={cn('inline-flex min-w-0 items-center gap-1 rounded-full px-1.5 font-semibold', l.note ? 'bg-warning-soft text-warning' : 'text-primary hover:underline')}
                    aria-expanded={noteFor === l.uid}
                  >
                    <MessageSquareText className="size-3 shrink-0" aria-hidden />
                    <span className="truncate">{l.note ?? 'Note'}</span>
                  </button>
                </p>
              </div>
              <div className="flex items-center rounded-lg border border-primary">
                <button type="button" aria-label="One less" onClick={() => change(l.uid, -1)} className="grid size-7 place-items-center text-primary">
                  <Minus className="size-3.5" />
                </button>
                <span className="w-6 text-center text-caption font-bold">{l.quantity}</span>
                <button type="button" aria-label="One more" onClick={() => change(l.uid, 1)} className="grid size-7 place-items-center text-primary">
                  <Plus className="size-3.5" />
                </button>
              </div>
              <button
                type="button"
                aria-label={`Remove ${l.name}`}
                onClick={() => change(l.uid, -l.quantity)}
                className="ml-1.5 grid size-8 place-items-center rounded-full text-text-muted hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="size-4" />
              </button>
              {noteFor === l.uid && (
                <div className="basis-full space-y-1.5 rounded-xl bg-surface-muted p-2">
                  <Input
                    autoFocus
                    value={l.note ?? ''}
                    maxLength={120}
                    placeholder="Note for the kitchen, e.g. less spicy"
                    aria-label={`Kitchen note for ${l.name}`}
                    onChange={(e) => setLineNote(l.uid, e.target.value)}
                    onKeyDown={(e) => e.key === 'Enter' && setNoteFor(null)}
                  />
                  <div className="flex flex-wrap gap-1">
                    {QUICK_NOTES.map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          setLineNote(l.uid, n)
                          setNoteFor(null)
                        }}
                        className="rounded-full border border-border bg-surface px-2 py-0.5 text-small font-medium text-text-secondary hover:border-primary hover:text-primary"
                      >
                        {n}
                      </button>
                    ))}
                  </div>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <div className="grid grid-cols-2 gap-2">
        <div className="space-y-1">
          <Label htmlFor="pos-phone">
            Mobile <span className="font-normal text-text-secondary">(optional)</span>
          </Label>
          <Input id="pos-phone" inputMode="numeric" value={phone} placeholder="10 digits" onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
          {mobileOk(phone) && <p className="text-small text-text-secondary">Saved to your customers with this bill.</p>}
        </div>
        <div className="space-y-1">
          <Label htmlFor="pos-name">Name</Label>
          <Input id="pos-name" value={name} maxLength={80} onChange={(e) => setName(e.target.value)} />
        </div>
      </div>
      {quote?.customer && <p className="-mt-1 text-small font-semibold text-success">✓ Listee customer · {quote.customer.name}</p>}

      {coupons.length > 0 && (
        <div className="space-y-1.5">
          <p className="text-small font-bold text-foreground">{quote?.customer ? 'Coupons for this customer' : 'Shop coupons'}</p>
          {coupons.map((c) => (
            <div key={c.code} className={cn('flex items-center gap-2 rounded-xl border p-2', coupon === c.code ? 'border-success bg-success-soft' : 'border-border')}>
              <Ticket className="size-4 shrink-0 text-primary" aria-hidden />
              <div className="min-w-0 flex-1">
                <p className="text-caption font-bold">
                  {c.code} {c.personal && <Badge tone="warning" size="sm">Earned</Badge>}
                </p>
                <p className="truncate text-small text-text-secondary">
                  {c.minBillMet ? `Saves ${money(c.saves)}` : `Needs a bill of ${money(c.minBill ?? 0)}`}
                </p>
              </div>
              <Button size="sm" variant={coupon === c.code ? 'ghost' : 'outline'} disabled={!c.minBillMet && coupon !== c.code} onClick={() => setCoupon(coupon === c.code ? null : c.code)}>
                {coupon === c.code ? 'Remove' : 'Apply'}
              </Button>
            </div>
          ))}
        </div>
      )}

      {modes.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {modes.map((m) => (
            <button key={m} type="button" onClick={() => pickMode(m)} aria-pressed={mode === m} className={cn('rounded-full border px-3 py-1 text-small font-semibold', mode === m ? 'border-primary bg-primary-soft text-primary' : 'border-border text-text-secondary')}>
              {SERVICE_LABELS[m] ?? m}
            </button>
          ))}
        </div>
      )}
      {mode === 'dine_in' && tables.length > 0 && (
        <TablePicker tables={tables} areas={liveTables?.areas ?? []} selected={table} onPick={setTable} />
      )}
      {mode === 'delivery' && <Input value={address} placeholder="Delivery address *" onChange={(e) => setAddress(e.target.value)} />}
      <Input value={note} placeholder="Note for kitchen (optional)" maxLength={300} onChange={(e) => setNote(e.target.value)} />

      <div className="space-y-0.5 border-t border-border pt-2 text-caption">
        <Row label="Items" value={money(quote?.subtotal ?? localTotal)} />
        {!!quote?.billDiscount && <Row label="Shop discount" value={`−${money(quote.billDiscount)}`} green />}
        {!!quote?.couponDiscount && <Row label={`Coupon ${coupon ?? ''}`} value={`−${money(quote.couponDiscount)}`} green />}
        {!!quote?.deliveryFee && <Row label="Delivery" value={money(quote.deliveryFee)} />}
        <div className="flex items-center justify-between pt-1 text-body font-extrabold text-foreground">
          <span>Total</span>
          <span>{money(total)}</span>
        </div>
      </div>

      {mode === 'dine_in' ? (
        // Dine-in pays at the end: send the order now, take the money when
        // the table asks for the bill (Orders → Collect).
        <div className="space-y-2">
          <Button className="w-full" size="lg" disabled={!cart.length} isLoading={saving} onClick={() => void save(null, 'kot')} leftIcon={<ChefHat className="size-5" />}>
            Send to kitchen · pay at the end
          </Button>
          <button
            type="button"
            disabled={!cart.length || saving}
            onClick={() => setPayOpen(true)}
            className="w-full text-center text-caption font-semibold text-text-secondary underline-offset-2 hover:text-foreground hover:underline disabled:opacity-50"
          >
            Paying now instead? Collect {money(total)}
          </button>
        </div>
      ) : (
        // Pickup, takeaway, delivery: the customer pays before leaving.
        <div className="space-y-2">
          <div className="grid grid-cols-2 gap-2">
            <Button disabled={!cart.length} isLoading={saving} onClick={() => void save('cod', true)} leftIcon={<Banknote className="size-4" />}>
              Cash · print
            </Button>
            <Button disabled={!cart.length} isLoading={saving} onClick={() => void save('upi', true)} leftIcon={<Smartphone className="size-4" />}>
              UPI · print
            </Button>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" size="sm" disabled={!cart.length || saving} onClick={() => setPayOpen(true)} leftIcon={<Split className="size-4" />}>
              Card / khata / split
            </Button>
            <Button variant="ghost" size="sm" disabled={!cart.length || saving} onClick={() => void save(null, false)}>
              Pay later
            </Button>
          </div>
        </div>
      )}
    </div>
  )

  return (
    <div className="space-y-3 pb-24 lg:pb-4">
      <header className="flex flex-wrap items-center gap-2">
        <div className="min-w-0 flex-1">
          <h1 className="text-title font-bold text-foreground">POS · New bill</h1>
          <p className="text-caption text-text-secondary">Bill a walk-in customer and print the receipt.</p>
        </div>
        <Link
          to={ROUTES.owner.orders}
          className={cn(
            'inline-flex h-9 items-center gap-1.5 rounded-full px-3.5 text-caption font-bold',
            waiting > 0 ? 'animate-pulse bg-primary text-primary-foreground' : 'bg-foreground text-background',
          )}
        >
          <ClipboardList className="size-4" aria-hidden />
          {waiting > 0 ? `${waiting} new ${waiting === 1 ? 'order' : 'orders'}` : `Orders${activeOrders?.length ? ` · ${activeOrders.length} open` : ''}`}
        </Link>
        {last && (
          <Button variant="outline" size="sm" leftIcon={<Printer className="size-4" />} onClick={() => void doPrint(last, 'bill')}>
            Reprint #{last.token}
          </Button>
        )}
        {last && payee && lastDue > 0 && (
          <Button variant="outline" size="sm" leftIcon={<QrCode className="size-4" />} onClick={() => setUpiOpen(true)}>
            UPI QR #{last.token}
          </Button>
        )}
        {last && <SendPayMessageButton order={last} />}
        <Button
          variant="outline"
          size="sm"
          title="A short tick on this screen when a bill is saved. Customer orders ring separately (Orders page)."
          leftIcon={posSoundOn ? <Volume2 className="size-4" /> : <VolumeX className="size-4" />}
          onClick={() => {
            const next = !posSoundOn
            setPosSound(next)
            if (next) {
              armBeep()
              tick()
            }
          }}
        >
          POS sound {posSoundOn ? 'on' : 'off'}
        </Button>
        <Button variant="outline" size="sm" leftIcon={<Settings2 className="size-4" />} onClick={() => setPrinterOpen(true)}>
          Printer
        </Button>
      </header>

      <div className="grid gap-4 lg:grid-cols-[1fr_380px]">
        <div className="space-y-3">
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <Input value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Search item" className="pl-9" />
          </div>
          <div className="flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]">
            {sections.map((s) => (
              <button key={s} type="button" onClick={() => setSection(s)} className={cn('shrink-0 rounded-full border px-3 py-1.5 text-small font-semibold', section === s ? 'border-primary bg-primary text-primary-foreground' : 'border-border bg-surface text-text-secondary')}>
                {s}
              </button>
            ))}
          </div>

          {isLoading ? (
            <div className="flex justify-center py-10">
              <Spinner size={28} label="Loading items" />
            </div>
          ) : (
            <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 xl:grid-cols-4">
              {shownCombos.map((c) => (
                <ItemTile
                  key={`c-${c.id}`}
                  name={c.name}
                  price={c.comboPrice}
                  image={c.imageUrl ?? c.items.find((i) => i.imageUrl)?.imageUrl ?? null}
                  badge="Combo"
                  qty={cart.filter((l) => l.type === 'combo' && l.id === c.id).reduce((s, l) => s + l.quantity, 0)}
                  onTap={() => add({ type: 'combo', id: c.id, name: c.name, unitPrice: c.comboPrice, imageUrl: c.imageUrl })}
                />
              ))}
              {shownProducts.map((p) => (
                <ItemTile
                  key={p.id}
                  name={p.name}
                  price={p.variants.length ? Math.min(...p.variants.map((v) => v.sellingPrice)) : (p.effectivePrice ?? p.sellingPrice)}
                  from={p.variants.length > 1}
                  image={p.imageUrl}
                  qty={cart.filter((l) => l.type === 'product' && l.id === p.id).reduce((s, l) => s + l.quantity, 0)}
                  onTap={() => tapProduct(p)}
                />
              ))}
              {shownCombos.length + shownProducts.length === 0 && (
                <p className="col-span-full py-8 text-center text-caption text-text-secondary">No items here.</p>
              )}
            </div>
          )}
        </div>

        {/* Desktop: the bill alongside. */}
        <Card padding="md" className="sticky top-4 hidden max-h-[calc(100dvh-2rem)] self-start overflow-y-auto lg:block">
          {cartPanel}
        </Card>
      </div>

      {/* Phone: a bar that opens the bill. */}
      {cart.length > 0 && (
        <div className="fixed inset-x-0 bottom-[calc(4.75rem+env(safe-area-inset-bottom))] z-30 px-4 lg:hidden">
          <button type="button" onClick={() => setCartOpen(true)} className="flex w-full items-center gap-3 rounded-2xl bg-foreground px-4 py-3.5 text-background shadow-premium">
            <ShoppingCart className="size-5" aria-hidden />
            <span className="font-bold">{count} items</span>
            <span className="ml-auto text-body font-extrabold">{money(total)}</span>
          </button>
        </div>
      )}
      <Dialog open={cartOpen} onOpenChange={setCartOpen}>
        <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Bill</DialogTitle>
            <DialogDescription>Check the items, take the mobile number and the payment.</DialogDescription>
          </DialogHeader>
          {cartPanel}
        </DialogContent>
      </Dialog>

      <PaymentDialog
        open={payOpen}
        amount={total}
        busy={saving}
        printable
        phone={phone}
        name={name}
        onClose={() => setPayOpen(false)}
        onConfirm={(payment, print) => void save(null, print, payment)}
      />
      <OptionsDialog
        product={picking}
        onClose={() => setPicking(null)}
        onAdd={(line) => {
          add(line)
          setPicking(null)
        }}
      />
      {last && payee && (
        <UpiQrDialog open={upiOpen} onClose={() => setUpiOpen(false)} order={last} amount={lastDue} payee={payee} />
      )}
      <PrinterDialog
        open={printerOpen}
        settings={printer}
        billing={billing ?? null}
        shopName={shopName}
        onBillingSaved={(b) => qc.setQueryData(['pos-billing'], b)}
        onClose={() => setPrinterOpen(false)}
        onChange={(s) => {
          setPrinter(s)
          savePrinter(s)
        }}
        onTest={() =>
          void doPrint(
            {
              id: 'test', token: 'TEST', status: 'paid', serviceType: 'pickup', serviceLabel: 'Test print', paymentMethod: 'cod',
              paymentLabel: 'Cash', tableLabel: null, serviceAddress: null, subtotal: 100, coinsUsed: 0, coinDiscount: 0,
              deliveryFee: 0, total: 100, coinsEarned: 0, note: 'Printer works!', placedAt: new Date().toISOString(),
              confirmedAt: null, paidAt: null, completedAt: null, createdAt: null,
              items: [{ name: 'Sample item', itemType: 'product', unitPrice: 100, quantity: 1, lineTotal: 100 }],
            },
            'both',
          )
        }
      />
    </div>
  )
}

function apiLine(l: Line) {
  return { type: l.type, id: l.id, quantity: l.quantity, variant: l.variant, addons: l.addons?.length ? l.addons : undefined, note: l.note?.trim() || undefined }
}

function Row({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between', green ? 'text-success' : 'text-text-secondary')}>
      <span>{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}

function Thumb({ src }: { src: string | null }) {
  return src ? (
    <img src={src} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover" />
  ) : (
    <span className="size-10 shrink-0 rounded-lg bg-surface-muted" />
  )
}

function ItemTile({ name, price, from, image, badge, qty, onTap }: { name: string; price: number; from?: boolean; image: string | null; badge?: string; qty: number; onTap: () => void }) {
  return (
    <button
      type="button"
      onClick={onTap}
      className={cn(
        'relative flex flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-transform active:scale-[0.98]',
        qty > 0 ? 'border-2 border-primary' : 'border-border',
      )}
    >
      {image ? (
        <img src={image} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
      ) : (
        <span className="grid aspect-[4/3] w-full place-items-center bg-surface-muted text-title font-bold text-text-muted">{name.charAt(0)}</span>
      )}
      {badge && <Badge tone="premium" size="sm" className="absolute left-2 top-2">{badge}</Badge>}
      {qty > 0 && (
        <span className="absolute right-2 top-2 grid size-7 place-items-center rounded-full bg-primary text-caption font-extrabold text-primary-foreground">{qty}</span>
      )}
      <span className="p-2">
        <span className="line-clamp-2 text-caption font-semibold text-foreground">{name}</span>
        <span className="block text-caption font-extrabold">{from ? 'from ' : ''}{money(price)}</span>
      </span>
    </button>
  )
}

function OptionsDialog({ product, onClose, onAdd }: { product: Product | null; onClose: () => void; onAdd: (line: Omit<Line, 'key' | 'uid'>) => void }) {
  const [variant, setVariant] = useState<string | undefined>()
  const [addons, setAddons] = useState<string[]>([])
  const [qty, setQty] = useState(1)

  useEffect(() => {
    setVariant(product?.variants[0]?.id)
    setAddons([])
    setQty(1)
  }, [product])

  const unit = useMemo(() => {
    if (!product) return 0
    const v = product.variants.find((x) => x.id === variant)
    const base = v ? v.sellingPrice : (product.effectivePrice ?? product.sellingPrice)
    return base + product.addons.filter((a) => a.id && addons.includes(a.id)).reduce((s, a) => s + a.price, 0)
  }, [product, variant, addons])

  if (!product) return null
  const v = product.variants.find((x) => x.id === variant)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm">
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>Pick the size and add-ons.</DialogDescription>
        </DialogHeader>
        {product.variants.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {product.variants.map((x) => (
              <button key={x.id} type="button" onClick={() => setVariant(x.id)} className={cn('rounded-xl border px-3 py-2 text-caption font-semibold', variant === x.id ? 'border-primary bg-primary-soft text-primary' : 'border-border')}>
                {x.name} · {money(x.sellingPrice)}
              </button>
            ))}
          </div>
        )}
        {product.addons.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-caption font-bold">Add-ons</p>
            {product.addons.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-caption">
                <input
                  type="checkbox"
                  checked={!!a.id && addons.includes(a.id)}
                  onChange={(e) => a.id && setAddons(e.target.checked ? [...addons, a.id] : addons.filter((x) => x !== a.id))}
                />
                <span className="flex-1">{a.name}</span>
                <span>+{money(a.price)}</span>
              </label>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="One less"><Minus className="size-4" /></Button>
          <span className="w-6 text-center font-bold">{qty}</span>
          <Button variant="outline" size="sm" onClick={() => setQty(Math.min(50, qty + 1))} aria-label="One more"><Plus className="size-4" /></Button>
          <span className="ml-auto text-body font-extrabold">{money(unit * qty)}</span>
        </div>
        <DialogFooter>
          <Button
            fullWidth
            onClick={() =>
              onAdd({
                type: 'product',
                id: product.id,
                name: v ? `${product.name} (${v.name})` : product.name,
                unitPrice: unit,
                imageUrl: product.imageUrl,
                variant,
                addons,
                quantity: qty,
              })
            }
          >
            Add to bill
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** A big UPI QR to turn the screen towards the customer. */
function UpiQrDialog({ open, onClose, order, amount, payee }: { open: boolean; onClose: () => void; order: Order; amount: number; payee: UpiPayee }) {
  const src = useMemo(
    () => `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(upiPayLink(payee, amount, `Bill ${order.invoiceNo ?? order.token}`), 300))}`,
    [payee, amount, order.invoiceNo, order.token],
  )
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-w-sm text-center">
        <DialogHeader>
          <DialogTitle>Scan &amp; pay by UPI</DialogTitle>
          <DialogDescription>Order #{order.token}</DialogDescription>
        </DialogHeader>
        <img src={src} alt={`UPI QR to pay ₹${amount} to ${payee.name}`} className="mx-auto size-64 rounded-xl border border-border bg-white p-2" />
        <p className="text-display font-bold">₹{amount % 1 === 0 ? amount : amount.toFixed(2)}</p>
        <p className="text-caption font-semibold">{payee.name}</p>
        <p className="text-small text-text-secondary">{payee.vpa}</p>
        <p className="text-small text-text-secondary">When the money shows in your UPI app, mark the order paid by UPI.</p>
        <DialogFooter>
          <Button onClick={onClose}>Done</Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** The shop's UPI ID and the pay-by-UPI QR switch — saved on the server, for every device. */
function UpiSettings({ billing, shopName, onSaved }: { billing: BillingSettings | null; shopName: string; onSaved: (b: BillingSettings) => void }) {
  const [upiId, setUpiId] = useState(billing?.upiId ?? '')
  const [upiName, setUpiName] = useState(billing?.upiName ?? '')
  const [onBill, setOnBill] = useState(billing?.upiQrOnBill ?? false)
  const [withAmount, setWithAmount] = useState(billing?.upiQrWithAmount ?? true)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    setUpiId(billing?.upiId ?? '')
    setUpiName(billing?.upiName ?? '')
    setOnBill(billing?.upiQrOnBill ?? false)
    setWithAmount(billing?.upiQrWithAmount ?? true)
  }, [billing])

  const id = upiId.trim().toLowerCase()
  const error = id && !UPI_ID_PATTERN.test(id) ? 'Enter a UPI ID like shopname@okaxis' : onBill && !id ? 'Add your UPI ID to print the QR' : null
  const changed =
    id !== (billing?.upiId ?? '') ||
    upiName.trim() !== (billing?.upiName ?? '') ||
    onBill !== (billing?.upiQrOnBill ?? false) ||
    withAmount !== (billing?.upiQrWithAmount ?? true)

  async function save() {
    setSaving(true)
    try {
      onSaved(await saveUpiSettings({ upiId: id || null, upiName: upiName.trim() || null, upiQrOnBill: onBill, upiQrWithAmount: withAmount }))
      toast.success('UPI settings saved')
    } catch (err) {
      fail(err)
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="space-y-3 rounded-xl border border-border p-3">
      <label className="flex items-center justify-between gap-3">
        <span>
          <span className="block text-caption font-semibold">Print UPI QR on unpaid bills</span>
          <span className="block text-small text-text-secondary">Customer scans and pays you directly. No fee.</span>
        </span>
        <Switch checked={onBill} onCheckedChange={setOnBill} />
      </label>
      <div className="space-y-1.5">
        <Label htmlFor="pr-upi">Your UPI ID</Label>
        <Input
          id="pr-upi"
          value={upiId}
          autoComplete="off"
          placeholder="e.g. shopname@okaxis"
          aria-invalid={Boolean(error)}
          onChange={(e) => setUpiId(e.target.value.replace(/\s/g, ''))}
        />
        <p className={cn('text-small', error ? 'text-destructive' : 'text-text-secondary')}>
          {error ?? 'Written under your PhonePe / Paytm / GPay QR sticker.'}
        </p>
      </div>
      <div className="space-y-1.5">
        <Label htmlFor="pr-upi-name">Name the customer sees</Label>
        <Input id="pr-upi-name" value={upiName} maxLength={60} placeholder={`Optional, e.g. ${shopName}`} onChange={(e) => setUpiName(e.target.value)} />
      </div>
      <label className="flex items-center justify-between gap-3">
        <span className="text-caption font-semibold">Fill the bill amount in the QR</span>
        <Switch checked={withAmount} onCheckedChange={setWithAmount} />
      </label>
      <Button size="sm" className="w-full" disabled={!changed || Boolean(error)} isLoading={saving} onClick={() => void save()}>
        Save UPI settings
      </Button>
    </div>
  )
}

function PrinterDialog({
  open,
  settings,
  billing,
  shopName,
  onBillingSaved,
  onClose,
  onChange,
  onTest,
}: {
  open: boolean
  settings: PrinterSettings
  billing: BillingSettings | null
  shopName: string
  onBillingSaved: (b: BillingSettings) => void
  onClose: () => void
  onChange: (s: PrinterSettings) => void
  onTest: () => void
}) {
  const [btName, setBtName] = useState<string | null>(connectedPrinterName())
  const [connecting, setConnecting] = useState(false)

  async function connect() {
    setConnecting(true)
    try {
      setBtName(await connectBluetoothPrinter())
      onChange({ ...settings, mode: 'bluetooth' })
      toast.success('Printer connected')
    } catch (err) {
      if (!(err instanceof Error && err.name === 'NotFoundError')) fail(err)
    } finally {
      setConnecting(false)
    }
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Receipt printer</DialogTitle>
          <DialogDescription>Saved on this computer or phone.</DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="grid grid-cols-2 gap-2">
            {(
              [
                ['browser', 'Browser print', 'USB, Wi-Fi or Bluetooth printer added to this computer'],
                ['bluetooth', 'Bluetooth (direct)', 'BLE thermal printer, straight from Chrome'],
              ] as const
            ).map(([m, title, hint]) => (
              <button key={m} type="button" onClick={() => onChange({ ...settings, mode: m })} className={cn('rounded-xl border p-3 text-left', settings.mode === m ? 'border-primary bg-primary-soft' : 'border-border')}>
                <span className="block text-caption font-bold">{title}</span>
                <span className="block text-small text-text-secondary">{hint}</span>
              </button>
            ))}
          </div>

          {settings.mode === 'bluetooth' && (
            <div className="flex items-center gap-2 rounded-xl bg-surface-muted p-3">
              <Bluetooth className="size-5 text-info" aria-hidden />
              <p className="min-w-0 flex-1 text-caption">
                {!bluetoothSupported()
                  ? 'This browser can’t reach Bluetooth. Use Chrome, or Browser print.'
                  : btName
                    ? `Connected: ${btName}`
                    : 'Not connected. Turn the printer on and connect.'}
              </p>
              {bluetoothSupported() && (
                <Button size="sm" isLoading={connecting} onClick={() => void connect()}>
                  {btName ? 'Change' : 'Connect'}
                </Button>
              )}
            </div>
          )}
          {settings.mode === 'browser' && (
            <p className="rounded-xl bg-surface-muted p-3 text-small text-text-secondary">
              Add the receipt printer to this computer once (Settings → Printers; Wi-Fi printers by their IP). In the print
              window pick it, set margins to “None”, and tick “Always use” so the next bills print faster.
            </p>
          )}

          <div className="space-y-1.5">
            <Label>Paper width</Label>
            <div className="flex gap-2">
              {([58, 80] as const).map((w) => (
                <button key={w} type="button" onClick={() => onChange({ ...settings, paper: w })} className={cn('flex-1 rounded-lg border py-2 text-caption font-bold', settings.paper === w ? 'border-primary bg-primary-soft text-primary' : 'border-border')}>
                  {w} mm
                </button>
              ))}
            </div>
          </div>

          <label className="flex items-center justify-between gap-3">
            <span className="text-caption font-semibold">Print the bill every time an order is saved</span>
            <Switch checked={settings.autoPrint} onCheckedChange={(v) => onChange({ ...settings, autoPrint: v })} />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="text-caption font-semibold">Also print a kitchen ticket (KOT)</span>
            <Switch checked={settings.kot} onCheckedChange={(v) => onChange({ ...settings, kot: v })} />
          </label>
          <div className="space-y-1.5">
            <Label htmlFor="pr-footer">Message at the bottom of the bill</Label>
            <Input id="pr-footer" value={settings.footer} maxLength={80} onChange={(e) => onChange({ ...settings, footer: e.target.value })} />
          </div>
          <UpiSettings billing={billing} shopName={shopName} onSaved={onBillingSaved} />
        </div>
        <DialogFooter className="gap-2">
          <Button variant="outline" leftIcon={<Printer className="size-4" />} onClick={onTest}>
            Test print
          </Button>
          <Button onClick={onClose} leftIcon={<X className="size-4" />}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/** "20:30" → "8:30 pm". */
function clock(hhmm: string): string {
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

/**
 * Pick the dine-in table: free tables as big tap targets (fingers and mouse
 * alike), booked ones marked with their time, busy ones (an open bill or
 * seated guests) kept out of the way behind "Show busy". Optional: a bill
 * without a table still goes through. Refreshes on its own, so a table shows
 * again as soon as its bill is paid.
 */
function TablePicker({
  tables,
  areas,
  selected,
  onPick,
}: {
  tables: LiveTable[]
  areas: { id: string; name: string }[]
  selected: string | null
  onPick: (id: string | null) => void
}) {
  const [showBusy, setShowBusy] = useState(false)
  const busy = tables.filter((t) => t.live.state === 'busy')
  const free = tables.length - busy.length
  const shown = tables
    .filter((t) => t.live.state !== 'busy' || showBusy || t.id === selected)
    .sort((a, b) => a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, undefined, { numeric: true }))

  // Tables grouped by area (Indoor, Rooftop…) when the shop has more than one.
  const areaName = new Map(areas.map((a) => [a.id, a.name]))
  const usedAreas = new Set(shown.map((t) => (t.areaId ? areaName.get(t.areaId) : undefined) ?? 'Other'))
  const groups =
    usedAreas.size > 1
      ? [...usedAreas].map((name) => ({
          name,
          tables: shown.filter((t) => ((t.areaId ? areaName.get(t.areaId) : undefined) ?? 'Other') === name),
        }))
      : [{ name: null, tables: shown }]

  return (
    <div className="space-y-1.5">
      <div className="flex items-center justify-between gap-2">
        <p className="flex items-center gap-1.5 text-small font-semibold text-foreground">
          <Armchair className="size-3.5 text-primary" aria-hidden />
          Table
          <span className="font-normal text-text-secondary">
            · {free} free{selected ? '' : ' · optional'}
          </span>
        </p>
        <div className="flex items-center gap-3">
          {selected && (
            <button type="button" onClick={() => onPick(null)} className="text-small font-semibold text-text-secondary hover:text-foreground">
              No table
            </button>
          )}
          {busy.length > 0 && (
            <button type="button" onClick={() => setShowBusy((v) => !v)} className="text-small font-semibold text-primary">
              {showBusy ? 'Hide busy' : `Show busy (${busy.length})`}
            </button>
          )}
        </div>
      </div>

      {shown.length === 0 ? (
        <p className="rounded-xl bg-surface-muted px-3 py-2 text-small text-text-secondary">
          Every table is busy right now. Save the bill without a table, or tap “Show busy” to add one more bill to a table.
        </p>
      ) : (
        <div role="radiogroup" aria-label="Table" className="max-h-44 space-y-2 overflow-y-auto pr-1">
          {groups.map((g) => (
            <div key={g.name ?? 'all'}>
              {g.name && <p className="mb-1 text-small font-semibold text-text-muted">{g.name}</p>}
              <div className="grid grid-cols-[repeat(auto-fill,minmax(4.5rem,1fr))] gap-1.5">
                {g.tables.map((t) => {
                  const on = t.id === selected
                  const isBusy = t.live.state === 'busy'
                  const booked = t.live.state === 'booked'
                  const sub = isBusy
                    ? t.live.token
                      ? `#${t.live.token}`
                      : 'Seated'
                    : booked
                      ? `Booked ${t.live.time ? clock(t.live.time) : ''}`.trim()
                      : t.capacity
                        ? `${t.capacity} seats`
                        : 'Free'
                  return (
                    <button
                      key={t.id}
                      type="button"
                      role="radio"
                      aria-checked={on}
                      onClick={() => onPick(on ? null : t.id)}
                      title={
                        isBusy
                          ? `Busy${t.live.token ? ` · order #${t.live.token}` : ''}${t.live.amount ? ` · ${money(t.live.amount)}` : ''}. A new bill here is added to this table.`
                          : booked
                            ? `Booked${t.live.name ? ` by ${t.live.name}` : ''}${t.live.time ? ` for ${clock(t.live.time)}` : ''}`
                            : undefined
                      }
                      className={cn(
                        'flex min-h-11 flex-col items-center justify-center rounded-xl border px-1.5 py-1 text-center leading-tight transition-colors',
                        on
                          ? 'border-primary bg-primary text-primary-foreground'
                          : isBusy
                            ? 'border-dashed border-border bg-surface-muted text-text-secondary'
                            : booked
                              ? 'border-warning/50 bg-surface text-foreground hover:border-primary'
                              : 'border-border bg-surface text-foreground hover:border-primary',
                      )}
                    >
                      <span className="max-w-full truncate text-caption font-bold">{t.label}</span>
                      <span
                        className={cn(
                          'max-w-full truncate text-[11px]',
                          on ? 'text-primary-foreground/80' : booked ? 'text-warning' : 'text-text-muted',
                        )}
                      >
                        {sub}
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}
