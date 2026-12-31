import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type KeyboardEvent as ReactKeyboardEvent,
  type ReactNode,
  type RefObject,
} from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Link, useSearchParams } from 'react-router-dom'
import {
  ArrowLeft,
  ArrowRight,
  Banknote,
  BellRing,
  Check,
  ChefHat,
  Armchair,
  ChevronDown,
  Link2,
  Pencil,
  Minus,
  Plus,
  Printer,
  ReceiptText,
  Smartphone,
  Split,
  Ticket,
  Trash2,
  XCircle,
} from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/feedback/Spinner'
import { useBackSteps } from '@/hooks/useBackSteps'
import { usePageTitle } from '@/hooks/usePageTitle'
import {
  usePosFavourite,
  useProductCategories,
  useProducts,
} from '@/features/owner/hooks/useProducts'
import { useCombos } from '@/features/owner/hooks/useCombos'
import { useOrderStatus, useOwnerOrders } from '@/features/owner/hooks/useOrders'
import { sizePrice } from '@/features/owner/sizes'
import type { Product } from '@/features/owner/productTypes'
import { cancelKotWaiting, type Order, type OrderChannel, type OrderStatusKey, type PaymentInput, type PaymentMethodKey } from '@/features/owner/orderTypes'
import { CHANNEL_META } from '@/features/owner/orderStage'
import { PaymentDialog } from '@/features/pos/PaymentDialog'
import { OptionsDialog } from '@/features/pos/OptionsDialog'
import { MenuPicker, type PickedLine } from '@/features/pos/MenuPicker'
import { score, splitQty } from '@/features/pos/menuSearch'
import { loadPrinter } from '@/features/pos/printing'
import { useKotFor, useKotOnAccept, usePrintOrder, usePrintPaid } from '@/features/pos/usePrintOrder'
import { PickupBoard } from '@/features/owner/components/PickupBoard'
import { useServiceSettings } from '@/features/owner/hooks/useServiceSettings'
import { PosTopBar } from '@/features/owner/components/PosTopBar'
import { MobileMenu } from '@/features/pos/MobileMenu'
import { FinalBillButton, FinalBillDialog } from '@/features/owner/components/FinalBillButton'
import { CancelKotAsk } from '@/features/owner/components/CancelKotAsk'
import { CancelOrderDialog } from '@/features/owner/components/CancelOrderDialog'
import { EditOrderDialog } from '@/features/owner/components/EditOrderDialog'
import { apiClient } from '@/services/apiClient'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { useAccess } from '@/features/owner/staffAccess'
import { useNow } from '@/features/owner/timer'

/* ------------------------------------------------------------------ types */

interface Line extends PickedLine {
  key: string
}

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

interface TableBill {
  id: string
  token: string
  bill: string | null
  amount: number
  since: string | null
  /** kot: with the kitchen · running: eating · printed: bill handed over. */
  stage?: TableStage
  name?: string | null
  phone?: string | null
  /** The shop's label for this party ("Seat 2"). */
  tag?: string | null
  printed?: boolean
  /** Other tables this party also sits at ("T4"). */
  joined?: string[]
  /** placed: ordered from the table's QR, still to accept. */
  status?: string
  /** Where it came from: counter · waiter · table_qr · app. */
  channel?: OrderChannel
}

/** A table joined to a party's bill on another table: tapping it opens that bill. */
interface JoinedTo {
  id: string
  token: string
  bill: string | null
  /** "T3-A" */
  name: string
  tableId?: string | null
  amount: number
  stage?: TableStage
  printed?: boolean
}

type TableStage = 'kot' | 'running' | 'printed'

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
    since?: string
    bills?: TableBill[]
    nextBill?: string
    stage?: TableStage
    joinedTo?: JoinedTo
  }
}

interface LiveTables {
  areas: { id: string; name: string; kind: string }[]
  tables: LiveTable[]
}

/** Where this order goes: a new bill on a table (T5-B), more on a running one, or no table. */
interface Target {
  tableId: string | null
  /** "T5-B", or null without a table. */
  name: string | null
  /** Adding to this running bill instead of opening a new one. */
  addTo: TableBill | null
}

/** A bill left with items on it that were not sent: it waits here until it is opened again. */
interface Draft {
  cart: Line[]
  phone: string
  name: string
  note: string
  address: string
  coupon: string | null
  discType: 'percent' | 'amount'
  discValue: string
  tableTag: string
  joinPending: string[]
}

/** One draft per running bill, per new bill on a table, and one for the counter. */
const COUNTER = 'counter'
const draftKey = (t: Target | null) => t?.addTo?.id ?? (t?.tableId ? `new:${t.tableId}` : COUNTER)

/* ---------------------------------------------------------------- helpers */

const SERVICE_LABELS: Record<string, string> = {
  dine_in: 'Dine-in',
  pickup: 'Pickup',
  takeaway: 'Takeaway',
  delivery: 'Delivery',
}
const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const mobileOk = (s: string) => /^[6-9]\d{9}$/.test(s)
const QUICK_DISCOUNTS = [
  { type: 'percent', value: 5 },
  { type: 'percent', value: 10 },
  { type: 'amount', value: 20 },
  { type: 'amount', value: 50 },
] as const

function fail(err: unknown) {
  toast.error(
    err instanceof ApiError
      ? err.reason
      : err instanceof Error
        ? err.message
        : MESSAGES.errors.generic,
  )
}

function clock(hhmm?: string): string {
  if (!hhmm) return ''
  const [h, m] = hhmm.split(':').map(Number)
  if (Number.isNaN(h) || Number.isNaN(m)) return hhmm
  return `${h % 12 || 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'am' : 'pm'}`
}

const byLabel = (a: LiveTable, b: LiveTable) =>
  a.sortOrder - b.sortOrder || a.label.localeCompare(b.label, undefined, { numeric: true })

/** "5", "t5", "T-5" all find table "T5". */
function findTable(tables: LiveTable[], typed: string): LiveTable | undefined {
  const norm = (s: string) => s.toLowerCase().replace(/[^a-z0-9]/g, '')
  const q = norm(typed)
  if (!q) return undefined
  return (
    tables.find((t) => norm(t.label) === q) ??
    tables.find((t) => norm(t.label).replace(/^[a-z]+/, '') === q.replace(/^[a-z]+/, '')) ??
    tables.find((t) => norm(t.label).startsWith(q))
  )
}

const apiLine = (l: Line) => ({
  type: l.type,
  id: l.id,
  quantity: l.quantity,
  variant: l.variant,
  addons: l.addons?.length ? l.addons : undefined,
})

/* ------------------------------------------------------------------- page */

/**
 * Quick order — the counter flow tablets and laptops are used to: pick the
 * table from big boxes (green free, red busy, amber booked), type the dish and
 * quantity, then the mobile (n/10) and name, and send. A table already eating
 * gets a second bill with its own letter (T5-B), or more on its running bill.
 * Pickup takes its discount here; dine-in gives it at the end, in Final bill.
 */
/** A computer screen (1024 px and wider); phones and tablets get the app-style bill. */
function useWide(): boolean {
  const query = '(min-width: 1024px)'
  const [wide, setWide] = useState(() => typeof window === 'undefined' || window.matchMedia(query).matches)
  useEffect(() => {
    const mql = window.matchMedia(query)
    const onChange = () => setWide(mql.matches)
    onChange()
    mql.addEventListener('change', onChange)
    return () => mql.removeEventListener('change', onChange)
  }, [])
  return wide
}

export function QuickOrderPage() {
  usePageTitle('Quick order')
  const wide = useWide()
  // Phone / tablet: pick the dishes first, then Next for the bill.
  const [step, setStep] = useState<'menu' | 'review'>('menu')
  const [clearAsk, setClearAsk] = useState(false)
  const qc = useQueryClient()
  const print = usePrintOrder()
  const printPaid = usePrintPaid()
  const kotFor = useKotFor()
  const setStatus = useOrderStatus()
  const { data: products = [], isLoading } = useProducts()
  const { data: combos = [] } = useCombos()
  const { data: categories } = useProductCategories()
  const { data: activeOrders } = useOwnerOrders('active')
  const { data: service } = useQuery({
    queryKey: ['pos-service-settings'],
    queryFn: () =>
      apiClient
        .get<{ modes?: string[]; defaultMode?: string }>('business/service-settings')
        .catch(() => ({ modes: ['pickup'], defaultMode: 'pickup' })),
  })
  const modes = useMemo(() => (service?.modes?.length ? service.modes : ['pickup']), [service])
  const { data: liveTables } = useQuery({
    queryKey: ['pos-tables-live'],
    queryFn: () => apiClient.get<LiveTables>('business/tables/live'),
    enabled: modes.includes('dine_in'),
    refetchInterval: 15_000,
  })
  const tables = useMemo(
    () =>
      (liveTables?.tables ?? [])
        .filter((t) => t.status === 'active' && t.live.state !== 'off')
        .sort(byLabel),
    [liveTables],
  )
  const hasTables = modes.includes('dine_in') && tables.length > 0

  const [mode, setMode] = useState<string>('pickup')
  const modeChosen = useRef(false)
  // Pickup / takeaway / delivery: the counter bill, or the board of open orders.
  const [view, setView] = useState<'bill' | 'board'>('bill')
  // The counter bill was opened from that board, so Back returns to it.
  const [fromBoard, setFromBoard] = useState(false)
  // From the Orders pill: ?board=1 opens the pickup board, ?mode=dine_in the tables.
  const [params, setParams] = useSearchParams()
  useEffect(() => {
    const wantBoard = params.get('board') === '1'
    const wantMode = params.get('mode')
    const wantNew = params.get('new') === '1'
    if ((!wantBoard && !wantMode && !wantNew) || !service) return
    if (wantNew) {
      // "New order" from the Orders screen: a counter bill of the first service that is not dine-in.
      const pick = modes.find((m) => m !== 'dine_in') ?? modes[0]
      modeChosen.current = true
      setMode(pick)
      setView('bill')
      setFromBoard(false)
      openBill(pick === 'dine_in' ? { tableId: null, name: null, addTo: null } : null)
    } else if (wantMode && modes.includes(wantMode)) {
      modeChosen.current = true
      setMode(wantMode)
      leaveBill()
      if (wantMode !== 'dine_in') setView('board')
    } else if (wantBoard) {
      // The service with a new order waiting, else the first that is not dine-in.
      const others = modes.filter((m) => m !== 'dine_in')
      const waiting = others.find((m) => activeOrders?.some((o) => o.status === 'placed' && o.serviceType === m))
      const pick = waiting ?? others[0]
      if (pick) {
        modeChosen.current = true
        setMode(pick)
        leaveBill()
        setView('board')
      }
    }
    setParams({}, { replace: true })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [params, service, modes, activeOrders, setParams])
  useEffect(() => {
    if (modeChosen.current && modes.includes(mode)) return
    // Shops with tables start on the table board; others on their default.
    const preferred =
      modes.includes('dine_in') && tables.length > 0 ? 'dine_in' : service?.defaultMode
    setMode(preferred && modes.includes(preferred) ? preferred : modes[0])
  }, [modes, mode, tables.length, service?.defaultMode])

  const [target, setTarget] = useState<Target | null>(null)
  const [choosing, setChoosing] = useState<LiveTable | null>(null)
  const [cart, setCart] = useState<Line[]>([])
  const [phone, setPhone] = useState('')
  const [name, setName] = useState('')
  const [note, setNote] = useState('')
  const [address, setAddress] = useState('')
  const [coupon, setCoupon] = useState<string | null>(null)
  const [couponsOpen, setCouponsOpen] = useState(false)
  const [discType, setDiscType] = useState<'percent' | 'amount'>('percent')
  const [discValue, setDiscValue] = useState('')
  const [quote, setQuote] = useState<Quote | null>(null)
  const [saving, setSaving] = useState(false)
  const [payOpen, setPayOpen] = useState(false)
  const [picking, setPicking] = useState<{
    product: Product
    quantity: number
    variant?: string
  } | null>(null)
  const [collecting, setCollecting] = useState<Order | null>(null)
  // A running bill being cancelled (with a reason).
  const [cancelling, setCancelling] = useState<Order | null>(null)
  // The final bill opened from a table's 🖨 on the board.
  const [billFor, setBillFor] = useState<Order | null>(null)
  // A bill open in the POS edit screen (items, table, customer, discount).
  const [editing, setEditing] = useState<Order | null>(null)
  // The shop's own label for a new party at the table ("Seat 2"), optional.
  const [tableTag, setTableTag] = useState('')
  // "Join tables": more tables for this one party (uuids, for a bill not sent yet).
  const [joinPending, setJoinPending] = useState<string[]>([])
  const [joinOpen, setJoinOpen] = useState(false)
  const favourite = usePosFavourite()
  // Staff do here what the owner ticked for them.
  const { can, canOpen, guard } = useAccess()
  // Discount and kitchen note open on a tap: most bills need neither.
  const [discountOpen, setDiscountOpen] = useState(false)
  const [noteOpen, setNoteOpen] = useState(false)

  const isDineIn = mode === 'dine_in'
  // Dine-in with tables: the board first, then the items.
  const onBoard = isDineIn && hasTables && target === null
  // Dine-in is on but the shop has no table yet: adding one comes first.
  const noTables = isDineIn && !!liveTables && !hasTables && target === null
  const addingToRunning = !!target?.addTo

  const tableRef = useRef<HTMLInputElement>(null)
  const itemRef = useRef<HTMLInputElement>(null)
  const qtyRef = useRef<HTMLInputElement>(null)
  const phoneRef = useRef<HTMLInputElement>(null)
  const nameRef = useRef<HTMLInputElement>(null)
  const discRef = useRef<HTMLInputElement>(null)
  const saveRef = useRef<HTMLButtonElement>(null)
  const focus = (r: RefObject<HTMLElement | null>) => setTimeout(() => r.current?.focus(), 0)

  useEffect(() => {
    // On a phone, focusing a box would pop the keyboard over the menu.
    if (!wide) return
    if (onBoard) focus(tableRef)
    else if (!noTables) focus(itemRef)
  }, [onBoard, noTables, mode, wide])

  /* ----- price from the server (coupons, shop discount, delivery) ----- */
  const seq = useRef(0)
  const cartKey = JSON.stringify(cart.map((l) => [l.key, l.quantity]))
  useEffect(() => {
    if (cart.length === 0 || addingToRunning) {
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
  }, [cartKey, mode, phone, coupon, addingToRunning])

  const localTotal = cart.reduce((s, l) => s + l.unitPrice * l.quantity, 0)
  const count = cart.reduce((s, l) => s + l.quantity, 0)
  const subtotal = quote?.subtotal ?? localTotal
  const afterOffers = subtotal - (quote?.billDiscount ?? 0) - (quote?.couponDiscount ?? 0)
  const discNum = Number(discValue) || 0
  const discBad = discType === 'percent' && discNum > 100
  // Pickup takes the shop's discount here; dine-in at the end (Final bill).
  const discAmount =
    isDineIn || discBad
      ? 0
      : Math.round(
          Math.min(afterOffers, discType === 'percent' ? (afterOffers * discNum) / 100 : discNum) *
            100,
        ) / 100
  const total = Math.max(0, (quote?.total ?? localTotal) - discAmount)

  /* ----------------------------- cart ----------------------------- */
  // The line just added: the bill scrolls to it and it glows for a moment.
  const [flash, setFlash] = useState<{ key: string; n: number } | null>(null)
  const billBox = useRef<HTMLDivElement>(null)
  const actionsRef = useRef<HTMLDivElement>(null)
  // Phone / tablet: the send bar is pinned above the bottom bar; the bill keeps
  // room under it (its height changes with dine-in Collect / Final bill rows).
  const [actionsH, setActionsH] = useState(0)
  // While the phone keyboard is up (typing coupon, mobile, name, note) the bar
  // goes back into the page under the fields, so it never covers what is typed.
  const [typing, setTyping] = useState(false)
  useEffect(() => {
    const el = actionsRef.current
    if (!el) return
    const ro = new ResizeObserver(() => setActionsH(el.offsetHeight))
    ro.observe(el)
    return () => ro.disconnect()
  })
  useEffect(() => {
    if (!flash) return
    const box = billBox.current
    const row = box?.querySelector<HTMLElement>(`[data-key="${CSS.escape(flash.key)}"]`)
    if (box && row) {
      const at = box.scrollTop + row.getBoundingClientRect().top - box.getBoundingClientRect().top
      box.scrollTo({ top: at - box.clientHeight / 2 + row.offsetHeight / 2, behavior: 'smooth' })
    }
    const t = setTimeout(() => setFlash(null), 1200)
    return () => clearTimeout(t)
  }, [flash])

  function add(line: PickedLine) {
    const key = [
      line.type,
      line.id,
      line.variant ?? '',
      [...(line.addons ?? [])].sort().join(','),
    ].join('|')
    setFlash((f) => ({ key, n: (f?.n ?? 0) + 1 }))
    setCart((c) => {
      const found = c.find((l) => l.key === key)
      if (found)
        return c.map((l) =>
          l.key === key ? { ...l, quantity: Math.min(99, l.quantity + line.quantity) } : l,
        )
      return [...c, { ...line, key }]
    })
  }
  const change = (key: string, by: number) =>
    setCart((c) =>
      c.flatMap((l) =>
        l.key !== key ? [l] : l.quantity + by > 0 ? [{ ...l, quantity: l.quantity + by }] : [],
      ),
    )
  const setQty = (key: string, q: number) =>
    setCart((c) =>
      c.map((l) => (l.key === key ? { ...l, quantity: Math.max(1, Math.min(99, q)) } : l)),
    )

  /** One less of a dish (its latest line), from the menu's − button. */
  function removeOne(type: 'product' | 'combo', id: string) {
    const line = [...cart].reverse().find((l) => l.type === type && l.id === id)
    if (line) change(line.key, -1)
  }

  // Items picked for one table must never land on another: each bill keeps its own.
  const drafts = useRef(new Map<string, Draft>())

  /** Leaves the bill on screen; what was not sent yet waits for it. */
  function leaveBill() {
    const key = draftKey(target)
    const draft: Draft = { cart, phone, name, note, address, coupon, discType, discValue, tableTag, joinPending }
    // The counter bill simply stays as it is, also when the service is switched.
    if (key === COUNTER) {
      setStep('menu')
      setTarget(null)
      setChoosing(null)
      return
    }
    resetBill()
    if (draft.cart.length === 0) return
    drafts.current.set(key, draft)
    toast.info(`${target?.name ?? 'Bill'}: ${count} ${count === 1 ? 'item' : 'items'} not sent yet`, 'Open it again to send them.')
  }

  /** Opens a bill, with what was left on it. */
  function openBill(next: Target | null) {
    const key = draftKey(target)
    const nextKey = draftKey(next)
    if (key !== nextKey) {
      // Items picked before the table was chosen go along to it.
      const carry = key === COUNTER && next?.tableId && cart.length > 0
      if (key !== COUNTER) leaveBill()
      const saved = drafts.current.get(nextKey)
      if (saved && !carry) {
        setCart(saved.cart)
        setPhone(saved.phone)
        setName(saved.name)
        setNote(saved.note)
        setAddress(saved.address)
        setCoupon(saved.coupon)
        setDiscType(saved.discType)
        setDiscValue(saved.discValue)
        setTableTag(saved.tableTag)
        setJoinPending(saved.joinPending)
      }
    }
    setStep('menu')
    setChoosing(null)
    setTarget(next)
  }

  function resetBill() {
    drafts.current.delete(draftKey(target))
    setStep('menu')
    setCart([])
    setPhone('')
    setName('')
    setNote('')
    setAddress('')
    setCoupon(null)
    setCouponsOpen(false)
    setDiscountOpen(false)
    setNoteOpen(false)
    setDiscValue('')
    setQuote(null)
    setTarget(null)
    setChoosing(null)
    setTableTag('')
    setJoinPending([])
  }

  function pickMode(m: string) {
    modeChosen.current = true
    setMode(m)
    leaveBill()
  }

  /** A tab of the POS bar: Dine-in opens the tables; Pickup & co. their open orders, or a new bill when there are none. */
  function openMode(m: string) {
    pickMode(m)
    if (m === 'dine_in') return
    setView(countOf(m) > 0 ? 'board' : 'bill')
    setFromBoard(false)
  }

  /** "Edit" on a pickup order: it opens here; what is added joins it and goes to the kitchen. */
  function addToOrder(o: Order) {
    // A counter bill still being written waits for "New order".
    if (cart.length > 0 && draftKey(target) === COUNTER) {
      const draft: Draft = { cart, phone, name, note, address, coupon, discType, discValue, tableTag, joinPending }
      resetBill()
      drafts.current.set(COUNTER, draft)
    }
    setView('bill')
    setFromBoard(true)
    openBill({
      tableId: null,
      name: `#${o.token}`,
      addTo: { id: o.id, token: o.token, bill: null, amount: o.total, since: o.placedAt ?? o.createdAt ?? null },
    })
    setTimeout(() => itemRef.current?.focus(), 0)
  }

  /** "New order" (F2): a fresh bill of the service shown; on Dine-in, a bill without a table. */
  function newOrder() {
    setView('bill')
    setFromBoard(true)
    const saved = drafts.current.get(COUNTER)
    if (saved && cart.length === 0) {
      drafts.current.delete(COUNTER)
      setCart(saved.cart)
      setPhone(saved.phone)
      setName(saved.name)
      setNote(saved.note)
      setAddress(saved.address)
      setCoupon(saved.coupon)
      setDiscType(saved.discType)
      setDiscValue(saved.discValue)
    }
    if (mode === 'dine_in') openBill({ tableId: null, name: null, addTo: null })
    setTimeout(() => itemRef.current?.focus(), 0)
  }

  /* ----------------------------- table ----------------------------- */
  function openTable(t: LiveTable) {
    // Joined to a party's bill on another table: open that bill.
    const j = t.live.joinedTo
    if (j) {
      openBill({
        tableId: j.tableId ?? t.id,
        name: j.name,
        addTo: { id: j.id, token: j.token, bill: j.bill, amount: j.amount, since: null },
      })
      return
    }
    const bills = t.live.bills ?? []
    // One party: straight into its bill. More: pick (or tap its small box).
    if (t.live.state === 'busy' && bills.length === 1) {
      const b = bills[0]
      openBill({ tableId: t.id, name: `${t.label}${b.bill ? `-${b.bill}` : ''}`, addTo: b })
      return
    }
    if (t.live.state === 'busy' && bills.length > 0) {
      setChoosing(t)
      return
    }
    openBill({ tableId: t.id, name: `${t.label}-${t.live.nextBill ?? 'A'}`, addTo: null })
  }

  /* ----------------------------- save ----------------------------- */
  async function save(paid: PaymentMethodKey | null, payment?: PaymentInput) {
    if (!cart.length || saving) return
    const mobile = payment?.customerPhone || phone
    if (mobile && !mobileOk(mobile)) {
      toast.error('Mobile needs all 10 digits — or leave it empty.')
      focus(phoneRef)
      return
    }
    if (mode === 'delivery' && !address.trim()) return toast.error('Add the delivery address.')
    if (discBad) return toast.error('A percent discount can be up to 100.')
    setSaving(true)
    try {
      let order: Order
      if (target?.addTo) {
        // More for a running bill: the kitchen gets only what is new.
        order = await apiClient.patch<Order>(`business/orders/${target.addTo.id}`, {
          add: cart.map(apiLine),
          ...(mobileOk(phone) ? { customerPhone: phone } : {}),
          ...(name.trim() ? { customerName: name.trim() } : {}),
        })
        toast.success(`Added to ${order.tableLabel ?? `#${order.token}`} · sent to the kitchen`)
        if (kotFor(order)) await print(order, 'kot-added')
        // A pickup order opened from its tile: back to the pickup orders.
        if (!isDineIn) setView('board')
      } else {
        order = await apiClient.post<Order>('business/orders', {
          items: cart.map(apiLine),
          serviceType: mode,
          table: isDineIn && target?.tableId ? target.tableId : undefined,
          tableTag: isDineIn && target?.tableId && tableTag.trim() ? tableTag.trim() : undefined,
          joinTables: isDineIn && target?.tableId && joinPending.length ? joinPending : undefined,
          customerPhone: mobile || undefined,
          customerName: name.trim() || payment?.customerName || undefined,
          couponCode: coupon ?? undefined,
          note: note.trim() || undefined,
          serviceAddress: mode === 'delivery' ? address.trim() : undefined,
          discount: !isDineIn && discNum > 0 ? { type: discType, value: discNum } : undefined,
          paid: paid ?? payment?.paid ?? undefined,
          payments: payment?.payments,
        })
        const where = order.tableLabel ? `Table ${order.tableLabel}` : `#${order.token}`
        toast.success(
          paid || payment
            ? `${where} · paid`
            : isDineIn
              ? `${where} · sent to the kitchen`
              : `${where} saved · pay later`,
        )
        const printer = loadPrinter()
        if (isDineIn && !paid && !payment) {
          if (kotFor(order)) await print(order, 'kot')
        } else if (printer.autoPrint) {
          // The bill prints by itself only when switched on (POS → Printer → print on its own);
          // the KOT comes with it when the shop wants one for this order type.
          await print(order, 'both')
        } else if (kotFor(order)) {
          // No bill printing here, but the kitchen still gets its ticket
          // (Settings → Order & KOT → KOT for pickup / delivery).
          await print(order, 'kot')
        }
      }
      setPayOpen(false)
      resetBill()
      void qc.invalidateQueries({ queryKey: ['owner'] })
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
    } catch (err) {
      fail(err)
    } finally {
      setSaving(false)
    }
  }

  /* --------------------------- keyboard --------------------------- */
  const keys = useRef<(e: KeyboardEvent) => void>(() => {})
  keys.current = (e: KeyboardEvent) => {
    if (document.querySelector('[role="dialog"]')) return
    const go = (fn: () => void) => {
      e.preventDefault()
      fn()
    }
    if (e.key === 'F6' && modes.length > 1)
      return go(() => pickMode(modes[(modes.indexOf(mode) + 1) % modes.length]))
    if (e.key === 'F2') return go(() => (showBoard ? newOrder() : (onBoard ? tableRef : itemRef).current?.focus()))
    if (e.key === 'F4' && !onBoard) return go(() => (phoneRef.current ?? saveRef.current)?.focus())
    if (e.key === 'Escape' && choosing) return go(() => setChoosing(null))
    if (onBoard || !cart.length || saving) return
    if (e.key === 'F9' || (e.key === 'Enter' && (e.ctrlKey || e.metaKey)))
      return go(() => void save(isDineIn || addingToRunning || !can('settle_bills') ? null : 'cod'))
    if (isDineIn || addingToRunning || !can('settle_bills')) return
    if (e.key === 'F10') return go(() => void save('upi'))
    if (e.key === 'F8') return go(() => setPayOpen(true))
    if (e.key === 'F7') return go(() => void save(null))
  }
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => keys.current(e)
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const coupons = quote?.coupons ?? []
  const runningOrder = target?.addTo
    ? activeOrders?.find((o) => o.id === target.addTo?.id)
    : undefined
  // The table of the bill open now, and the name its next party's bill gets (T5-B).
  const targetTable = target?.tableId ? tables.find((t) => t.id === target.tableId) : undefined
  const nextBillName = targetTable ? `${targetTable.label}-${targetTable.live.nextBill ?? 'B'}` : ''
  // Open orders of the service shown (pickup, takeaway, delivery), for its Orders button.
  const modeList = useMemo(() => (activeOrders ?? []).filter((o) => o.serviceType === mode), [activeOrders, mode])
  // Open orders per service, for the counts on the Dine-in / Pickup tabs.
  const countOf = (m: string) => (activeOrders ?? []).filter((o) => o.serviceType === m).length
  const newOf = (m: string) => (activeOrders ?? []).filter((o) => o.serviceType === m && o.status === 'placed').length

  /* ------------------------- pickup board ------------------------- */
  const serviceSettings = useServiceSettings()
  const kotOnAccept = useKotOnAccept()
  function boardAction(
    id: string,
    next: Exclude<OrderStatusKey, 'placed'>,
    paymentMethod?: PaymentMethodKey,
    payment?: PaymentInput,
    reason?: string,
    prepMinutes?: number,
  ) {
    setStatus.mutate(
      { id, status: next, paymentMethod, payment, reason, prepMinutes },
      {
        // The KOT prints on accept only when the shop asked for it; else the card's KOT button.
        onSuccess: (order) => {
          if (next === 'confirmed' && kotOnAccept(order)) void print(order, 'kot')
          void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
        },
        onError: fail,
      },
    )
  }
  const showBoard = !isDineIn && view === 'board'
  // Dine-in orders placed from a table QR, oldest first, still to accept.
  const freshDineIn = useMemo(
    () =>
      (activeOrders ?? [])
        .filter((o) => o.serviceType === 'dine_in' && o.status === 'placed')
        .sort((a, b) => new Date(a.placedAt ?? a.createdAt ?? 0).getTime() - new Date(b.placedAt ?? b.createdAt ?? 0).getTime()),
    [activeOrders],
  )

  /* --------------------------- join tables --------------------------- */
  // The other tables this party sits at: from the board for a running bill.
  const joinedNow = target?.addTo
    ? tables.filter((t) => t.live.joinedTo?.id === target.addTo?.id)
    : tables.filter((t) => joinPending.includes(t.id))

  function saveJoin(ids: string[]) {
    if (!target?.addTo) return setJoinPending(ids)
    apiClient
      .patch<Order>(`business/orders/${target.addTo.id}`, { joinTables: ids })
      .then((o) => {
        toast.success(`Now one bill: ${o.tableLabel ?? target.name}`)
        void qc.invalidateQueries({ queryKey: ['owner'] })
        void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
      })
      .catch(fail)
  }

  function mergeHere(t: LiveTable, b: TableBill) {
    if (!target?.addTo) return
    apiClient
      .post<Order>(`business/orders/${b.id}/merge`, { into: target.addTo.id })
      .then((o) => {
        toast.success(`${t.label}-${b.bill ?? ''} added · one bill ${money(o.total)}`)
        setTarget((cur) =>
          cur?.addTo ? { ...cur, addTo: { ...cur.addTo, amount: o.total } } : cur,
        )
        void qc.invalidateQueries({ queryKey: ['owner'] })
        void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
      })
      .catch(fail)
  }

  /* --------------------------- back button --------------------------- */
  // Board → bill → Next → a window on top: Back undoes the last of them.
  const billOpened = isDineIn ? target !== null : view === 'bill' && fromBoard
  const reviewing = !wide && step === 'review'
  const popups: [boolean, () => void][] = [
    [!!picking, () => setPicking(null)],
    [clearAsk, () => setClearAsk(false)],
    [payOpen, () => setPayOpen(false)],
    [!!collecting, () => setCollecting(null)],
    [!!cancelling, () => setCancelling(null)],
    [!!billFor, () => setBillFor(null)],
    [!!editing, () => setEditing(null)],
    [joinOpen, () => setJoinOpen(false)],
    [!!choosing, () => setChoosing(null)],
  ]
  const popupOpen = popups.some(([open]) => open)
  function goBack(to: number) {
    if (popupOpen) popups.forEach(([open, close]) => open && close())
    const under = Number(billOpened) + Number(reviewing)
    if (reviewing && to < under) setStep('menu')
    if (billOpened && to === 0) {
      leaveBill()
      if (!isDineIn) setView('board')
    }
  }
  useBackSteps(
    Number(billOpened) + Number(reviewing) + Number(popupOpen),
    goBack,
    ['board', 'mode', 'new'].some((k) => params.has(k)),
  )

  // A running bill opened only to look or to bill it: nothing new to send.
  const nothingNew = addingToRunning && cart.length === 0

  /* ------------------------------ view ------------------------------ */
  return (
    // On a computer the page is exactly the screen: the menu and the bill scroll
    // inside it and the KOT button never leaves. On a phone the page scrolls.
    <div className="space-y-3 pb-12 lg:flex lg:h-full lg:flex-col lg:gap-3 lg:space-y-0 lg:pb-0">
      {/* The POS bar: Dine-in · Pickup · Orders, search, printer, settings, New order (fixed on a computer). */}
      <PosTopBar
        modes={modes}
        active={mode}
        pinned={showBoard || onBoard}
        counts={(m) => ({ open: countOf(m), fresh: newOf(m) })}
        onMode={openMode}
        onNewOrder={isDineIn ? undefined : newOrder}
        newOrder={isDineIn ? 'hidden' : 'shown'}
        backToOrders={
          !isDineIn && !showBoard
            ? {
                label: `${SERVICE_LABELS[mode] ?? mode} orders`,
                count: modeList.length,
                onClick: () => {
                  leaveBill()
                  setView('board')
                },
              }
            : undefined
        }
      />
      {/* A table QR order waiting on the tables screen: accept it without hunting for the table. */}
      <AnimatePresence>
        {onBoard && freshDineIn.length > 0 && (
          <NewTableOrder
            key={freshDineIn[0].id}
            order={freshDineIn[0]}
            more={freshDineIn.length - 1}
            busy={setStatus.isPending}
            onAccept={() => boardAction(freshDineIn[0].id, 'confirmed', undefined, undefined, undefined, serviceSettings.data?.prepMinutes)}
            onReject={() => guard('cancel_orders', () => setCancelling(freshDineIn[0]))}
          />
        )}
      </AnimatePresence>

      {/* Food cancelled on a table and the KOT question left open: it waits here too. */}
      {onBoard &&
        (activeOrders ?? [])
          .filter((o) => o.serviceType === 'dine_in' && cancelKotWaiting(o).length > 0)
          .map((o) => (
            <CancelKotAsk key={o.id} order={o} name={o.tableLabel ?? `#${o.token}`} className="mb-3" />
          ))}

      {isLoading ? (
        <div className="flex justify-center py-16">
          <Spinner size={28} label="Loading the menu" />
        </div>
      ) : showBoard ? (
        <PickupBoard
          orders={modeList}
          onAction={boardAction}
          busy={setStatus.isPending}
          prepDefault={serviceSettings.data?.prepMinutes ?? 15}
          shopTimer={serviceSettings.data?.shopTimer ?? false}
          lateRing={serviceSettings.data?.lateRing ?? true}
          onEdit={addToOrder}
        />
      ) : noTables ? (
        <motion.section
          initial={{ opacity: 0, y: 8 }}
          animate={{ opacity: 1, y: 0 }}
          className="flex min-h-[55dvh] flex-1 flex-col items-center justify-center gap-3 px-4 text-center"
        >
          <span className="grid size-16 place-items-center rounded-full bg-primary-soft text-primary">
            <Armchair className="size-8" aria-hidden />
          </span>
          <h2 className="text-subtitle font-bold text-foreground">No tables yet</h2>
          <p className="max-w-xs text-body text-text-secondary">
            {canOpen(ROUTES.owner.tables)
              ? 'Add your tables once. Then tap a table here to make its bill.'
              : 'Ask the owner to add the tables. You can still make a bill.'}
          </p>
          {canOpen(ROUTES.owner.tables) && (
            <Button asChild size="lg" className="mt-2">
              <Link to={`${ROUTES.owner.tables}?add=1`}>
                <Plus className="size-5" aria-hidden /> Add table
              </Link>
            </Button>
          )}
          <Button variant="ghost" size="md" onClick={() => openBill({ tableId: null, name: null, addTo: null })}>
            Bill without a table
          </Button>
        </motion.section>
      ) : onBoard ? (
        <TableBoard
          canAddTable={canOpen(ROUTES.owner.tables)}
          tables={tables}
          areas={liveTables?.areas ?? []}
          inputRef={tableRef}
          onOpen={openTable}
          onBillPrint={(_t, b) => {
            const order = activeOrders?.find((o) => o.id === b.id)
            if (order) setBillFor(order)
            else toast.info('Loading the bill… try again in a second')
          }}
          onCollect={(_t, b) => {
            const order = activeOrders?.find((o) => o.id === b.id)
            if (order) guard('settle_bills', () => setCollecting(order))
            else toast.info('Loading the bill… try again in a second')
          }}
          onOpenBill={(t, b) =>
            openBill({ tableId: t.id, name: `${t.label}${b.bill ? `-${b.bill}` : ''}`, addTo: b })
          }
          onNewBill={(t) =>
            openBill({ tableId: t.id, name: `${t.label}-${t.live.nextBill ?? 'B'}`, addTo: null })
          }
          onAccept={(_t, b) => boardAction(b.id, 'confirmed', undefined, undefined, undefined, serviceSettings.data?.prepMinutes)}
          onReject={(_t, b) => {
            const order = activeOrders?.find((o) => o.id === b.id)
            if (order) guard('cancel_orders', () => setCancelling(order))
            else toast.info('Loading the bill… try again in a second')
          }}
        />
      ) : (
        <div className="grid gap-3 lg:min-h-0 lg:flex-1 lg:grid-cols-[minmax(0,1fr)_340px] lg:grid-rows-[minmax(0,1fr)] 2xl:grid-cols-[minmax(0,1fr)_400px]">
          {/* ------------- left: which bill, and the menu ------------- */}
          <div className="min-w-0 space-y-3 lg:flex lg:min-h-0 lg:flex-col lg:gap-3 lg:space-y-0">
            {isDineIn && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={leaveBill}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-caption font-bold text-red-600 transition hover:bg-red-100"
                >
                  <ArrowLeft className="size-4" aria-hidden /> {hasTables ? 'Back to tables' : 'Back'}
                </button>
                <span
                  className={cn(
                    'inline-flex h-9 items-center rounded-xl px-3 text-body font-extrabold',
                    target?.addTo
                      ? 'bg-rose-100 text-rose-700'
                      : target?.name
                        ? 'bg-emerald-100 text-emerald-700'
                        : 'bg-surface-muted text-foreground',
                  )}
                >
                  {target?.name ?? 'No table'}
                  {joinedNow.map((t) => ` + ${t.label}`).join('')}
                </span>
                <span className="text-caption text-text-secondary">
                  {target?.addTo
                    ? `Bill #${target.addTo.token} · ${money(runningOrder?.total ?? target.addTo.amount)}`
                    : target?.name
                      ? 'New bill'
                      : 'Dine-in without a table'}
                </span>
                {target?.addTo && target.tableId && (
                  <span className="flex flex-wrap gap-2 sm:ml-auto">
                    {runningOrder && (
                      <button
                        type="button"
                        onClick={() => setEditing(runningOrder)}
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-caption font-bold text-foreground transition hover:border-primary hover:text-primary"
                      >
                        <Pencil className="size-4" aria-hidden /> Edit bill
                      </button>
                    )}
                    {targetTable && (
                      <button
                        type="button"
                        onClick={() => openBill({ tableId: targetTable.id, name: nextBillName, addTo: null })}
                        title="Another party at this table gets its own bill"
                        className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-primary px-3 text-caption font-extrabold text-primary-foreground shadow-soft transition hover:bg-primary/90"
                      >
                        <Plus className="size-4" aria-hidden /> New bill {nextBillName}
                      </button>
                    )}
                  </span>
                )}
                {target?.tableId && (
                  <JoinedChips
                    joined={joinedNow}
                    onOpen={() => setJoinOpen(true)}
                    onRemove={(t) =>
                      saveJoin(joinedNow.filter((x) => x.id !== t.id).map((x) => x.id))
                    }
                  />
                )}
                {target?.tableId && (
                  <TagField
                    key={target.addTo?.id ?? target.name ?? ''}
                    initial={runningOrder?.tableTag ?? tableTag}
                    onSave={(v) => {
                      if (!target.addTo) return setTableTag(v)
                      apiClient
                        .patch<Order>(`business/orders/${target.addTo.id}`, { tableTag: v })
                        .then(() => {
                          toast.success(v ? `Label “${v}” saved` : 'Label removed')
                          void qc.invalidateQueries({ queryKey: ['owner'] })
                          void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
                        })
                        .catch(fail)
                    }}
                  />
                )}
              </div>
            )}

            {!isDineIn && target?.addTo && (
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => {
                    leaveBill()
                    setView('board')
                  }}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3 text-caption font-bold text-red-600 transition hover:bg-red-100"
                >
                  <ArrowLeft className="size-4" aria-hidden /> Back to orders
                </button>
                <span className="inline-flex h-9 items-center rounded-xl bg-rose-100 px-3 text-body font-extrabold text-rose-700">
                  {target.name}
                </span>
                <span className="text-caption text-text-secondary">
                  Adding to order #{target.addTo.token} ({money(runningOrder?.total ?? target.addTo.amount)}) — new items go to the kitchen
                </span>
                {runningOrder && (
                  <button
                    type="button"
                    onClick={() => setEditing(runningOrder)}
                    className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-border bg-surface px-3 text-caption font-bold text-foreground transition hover:border-primary hover:text-primary sm:ml-auto"
                  >
                    <Pencil className="size-4" aria-hidden /> Change quantities
                  </button>
                )}
              </div>
            )}

            {!wide && step === 'review' && (
              <button
                type="button"
                onClick={() => setStep('menu')}
                className="inline-flex h-11 items-center gap-2 rounded-xl border border-border bg-surface px-4 text-body font-bold text-foreground shadow-soft"
              >
                <ArrowLeft className="size-5" aria-hidden /> Add more items
              </button>
            )}

            {!wide && step === 'menu' && runningOrder && <CancelKotAsk order={runningOrder} />}
            {!wide && step === 'menu' && (
              <MobileMenu
                products={products}
                combos={combos}
                categories={categories}
                qtyOf={(type, id) =>
                  cart
                    .filter((l) => l.type === type && l.id === id)
                    .reduce((n, l) => n + l.quantity, 0)
                }
                onAdd={add}
                onMinus={removeOne}
                onOptions={(product, quantity, variant) => setPicking({ product, quantity, variant })}
              />
            )}

            {wide && (
              <MenuPicker
                products={products}
                combos={combos}
                categories={categories}
                qtyOf={(type, id) =>
                  cart
                    .filter((l) => l.type === type && l.id === id)
                    .reduce((n, l) => n + l.quantity, 0)
                }
                onPick={add}
                onOptions={(product, quantity, variant) => setPicking({ product, quantity, variant })}
                onFavourite={can('menu') ? favourite : undefined}
                searchBar={
                  <ItemEntry
                    products={products}
                    combos={combos}
                    categoryOrder={categories?.map((c) => c.name) ?? []}
                    itemRef={itemRef}
                    qtyRef={qtyRef}
                    onAdd={add}
                    onOptions={(product, quantity, variant) => setPicking({ product, quantity, variant })}
                    onDone={() => focus(isDineIn ? saveRef : phoneRef)}
                    onBack={() => {
                      if (!cart.length && isDineIn) leaveBill()
                    }}
                  />
                }
                noAll
                className="flex-1"
              />
            )}

            {!wide && step === 'review' && (
            <div className="space-y-2">
              {!nothingNew && (
                <p className="px-0.5 text-body font-extrabold text-foreground">
                  {count} {runningOrder ? 'new ' : ''}
                  {count === 1 ? 'item' : 'items'} {runningOrder ? 'to add' : 'on this bill'}
                </p>
              )}
              {runningOrder && <RunningBill order={runningOrder} unsent={count} onCancelled={resetBill} />}
              {!nothingNew && (
                <BillLines
                  cart={cart}
                  flashKey={flash?.key}
                  onChange={change}
                  onSetQty={setQty}
                  newKot={runningOrder ? (runningOrder.kotCount ?? 1) + 1 : null}
                />
              )}
            </div>
            )}
          </div>

          {/* ------------- right: total and send ------------- */}
          {/* On a computer the bill's items scroll here; the total and KOT below never move. */}
          {(wide || step === 'review') && (
          <aside className="space-y-3 lg:flex lg:min-h-0 lg:flex-col lg:gap-3 lg:space-y-0">
            <div
              ref={billBox}
              className="scroll-grab relative hidden min-h-20 space-y-2 overflow-y-auto pr-1 lg:block lg:flex-1"
            >
              {runningOrder && <RunningBill order={runningOrder} unsent={count} onCancelled={resetBill} />}
              <BillLines
                cart={cart}
                flashKey={flash?.key}
                onChange={change}
                onSetQty={setQty}
                newKot={runningOrder ? (runningOrder.kotCount ?? 1) + 1 : null}
              />
            </div>
            <div
              className={cn(
                'flex flex-col rounded-2xl border border-border bg-surface shadow-soft lg:max-h-[65%] lg:shrink-0 lg:overflow-hidden',
                // Only the pinned buttons are left on a phone: no empty box behind them.
                nothingNew && 'max-lg:border-0 max-lg:bg-transparent max-lg:shadow-none',
                !typing && 'max-lg:mb-[calc(var(--qo-actions,0px)-2rem)]',
              )}
              onFocus={(e) => {
                if (e.target.matches('input, textarea')) setTyping(true)
              }}
              onBlur={(e) => {
                if (e.target.matches('input, textarea')) setTyping(false)
              }}
              style={actionsH && !typing ? ({ '--qo-actions': `${actionsH}px` } as React.CSSProperties) : undefined}
            >
              {/* Scrolls inside only on a laptop; on a phone the page itself scrolls from here. */}
              <div className={cn('scroll-grab space-y-2 p-3 max-lg:overflow-visible! max-lg:overscroll-auto! lg:min-h-0 lg:flex-1 lg:overflow-y-auto', (nothingNew || (isDineIn && addingToRunning)) && 'hidden')}>
                {/* Coupons: closed by default, never applied on their own. Dine-in: in Final bill. */}
                {!isDineIn && !addingToRunning && coupons.length > 0 && (
                  <div className="rounded-xl border border-border">
                    <button
                      type="button"
                      onClick={() => setCouponsOpen((o) => !o)}
                      aria-expanded={couponsOpen}
                      className="flex w-full items-center gap-2 px-3 py-2.5 text-left text-caption font-bold"
                    >
                      <Ticket className="size-4 text-primary" aria-hidden />
                      <span className="flex-1">
                        {coupon ? `Coupon ${coupon} applied` : `Coupons (${coupons.length})`}
                        <span className="ml-1 font-normal text-text-muted">optional</span>
                      </span>
                      <ChevronDown
                        className={cn(
                          'size-4 text-text-muted transition',
                          couponsOpen && 'rotate-180',
                        )}
                        aria-hidden
                      />
                    </button>
                    {couponsOpen && (
                      <div className="space-y-1.5 border-t border-border p-2">
                        {coupons.map((c) => (
                          <div
                            key={c.code}
                            className={cn(
                              'flex items-center gap-2 rounded-lg p-2',
                              coupon === c.code ? 'bg-success-soft' : 'bg-surface-muted/60',
                            )}
                          >
                            <div className="min-w-0 flex-1">
                              <p className="text-caption font-bold">
                                {c.code}
                                {c.personal ? ' · earned' : ''}
                              </p>
                              <p className="truncate text-small text-text-secondary">
                                {c.minBillMet
                                  ? `Saves ${money(c.saves)}`
                                  : `Needs a bill of ${money(c.minBill ?? 0)}`}
                              </p>
                            </div>
                            <Button
                              size="sm"
                              variant={coupon === c.code ? 'ghost' : 'outline'}
                              disabled={!c.minBillMet && coupon !== c.code}
                              onClick={() => setCoupon(coupon === c.code ? null : c.code)}
                            >
                              {coupon === c.code ? 'Remove' : 'Apply'}
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Discount: pickup here; dine-in at the end, in Final bill. */}
                {!addingToRunning &&
                  (isDineIn || !(discountOpen || discNum > 0) ? null : (
                    <div className="space-y-1.5">
                      <p className="text-caption font-bold">
                        Discount <span className="font-normal text-text-muted">(optional)</span>
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5">
                        <div className="inline-flex rounded-lg border border-border p-0.5">
                          {(['percent', 'amount'] as const).map((t) => (
                            <button
                              key={t}
                              type="button"
                              onClick={() => setDiscType(t)}
                              aria-pressed={discType === t}
                              className={cn(
                                'rounded-md px-2.5 py-1 text-caption font-bold',
                                discType === t
                                  ? 'bg-primary text-primary-foreground'
                                  : 'text-text-secondary',
                              )}
                            >
                              {t === 'percent' ? '%' : '₹'}
                            </button>
                          ))}
                        </div>
                        <Input
                          ref={discRef}
                          className="h-9 w-20"
                          inputMode="decimal"
                          value={discValue}
                          placeholder="0"
                          aria-label={
                            discType === 'percent' ? 'Discount percent' : 'Discount amount'
                          }
                          aria-invalid={discBad}
                          onChange={(e) => setDiscValue(e.target.value.replace(/[^\d.]/g, ''))}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter' && !e.ctrlKey && !e.metaKey) {
                              e.preventDefault()
                              saveRef.current?.focus()
                            }
                          }}
                        />
                        {QUICK_DISCOUNTS.map((d) => (
                          <button
                            key={`${d.type}${d.value}`}
                            type="button"
                            onClick={() => {
                              setDiscType(d.type)
                              setDiscValue(String(d.value))
                            }}
                            className="rounded-full border border-border px-2 py-0.5 text-small font-semibold text-text-secondary hover:border-primary hover:text-primary"
                          >
                            {d.type === 'percent' ? `${d.value}%` : `₹${d.value}`}
                          </button>
                        ))}
                      </div>
                      {discBad && (
                        <p className="text-small text-destructive">
                          A percent discount can be up to 100.
                        </p>
                      )}
                    </div>
                  ))}

                {(!!quote?.billDiscount || !!quote?.couponDiscount || discAmount > 0 || !!quote?.deliveryFee) && (
                <div className="space-y-0.5 rounded-lg bg-surface-muted/60 px-2.5 py-1.5 text-small">
                  <Row label="Items" value={money(subtotal)} />
                  {!!quote?.billDiscount && (
                    <Row label="Shop offer" value={`− ${money(quote.billDiscount)}`} green />
                  )}
                  {!!quote?.couponDiscount && (
                    <Row
                      label={`Coupon ${coupon ?? ''}`}
                      value={`− ${money(quote.couponDiscount)}`}
                      green
                    />
                  )}
                  {discAmount > 0 && (
                    <Row
                      label={`Discount${discType === 'percent' ? ` ${discNum}%` : ''}`}
                      value={`− ${money(discAmount)}`}
                      green
                    />
                  )}
                  {!!quote?.deliveryFee && (
                    <Row label="Delivery" value={money(quote.deliveryFee)} />
                  )}
                </div>
                )}

                {/* Customer: mobile (n/10) → name, both optional. Dine-in asks at the end, in Final bill. */}
                {!isDineIn && (
                  <div className="grid grid-cols-2 gap-2">
                    <div className="relative">
                      <Input
                        id="qo-phone"
                        ref={phoneRef}
                        inputMode="numeric"
                        autoComplete="off"
                        value={phone}
                        placeholder="Mobile"
                        aria-label="Customer's mobile (optional)"
                        className={cn('h-10 pl-3 pr-12 text-body font-semibold', phone.length === 10 && !mobileOk(phone) && 'border-destructive')}
                        aria-invalid={phone.length > 0 && !mobileOk(phone)}
                        onChange={(e) => setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))}
                        onKeyDown={(e) => {
                          if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && !e.ctrlKey && !e.metaKey) {
                            e.preventDefault()
                            nameRef.current?.focus()
                          }
                        }}
                      />
                      <span
                        className={cn(
                          'pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-extrabold tabular-nums',
                          phone.length === 0 ? 'text-text-muted' : mobileOk(phone) ? 'text-emerald-700' : 'text-amber-700',
                        )}
                        aria-live="polite"
                      >
                        {phone.length}/10
                      </span>
                    </div>
                    <Input
                      id="qo-name"
                      ref={nameRef}
                      value={name}
                      maxLength={80}
                      placeholder="Name"
                      aria-label="Customer's name (optional)"
                      className="h-10 px-3 text-body"
                      onChange={(e) => setName(e.target.value)}
                      onKeyDown={(e) => {
                        if ((e.key === 'Enter' || (e.key === 'Tab' && !e.shiftKey)) && !e.ctrlKey && !e.metaKey) {
                          e.preventDefault()
                          ;(discRef.current ?? saveRef.current)?.focus()
                        }
                      }}
                    />
                    {((phone.length === 10 && !mobileOk(phone)) || quote?.customer) && (
                      <p className={cn('col-span-2 text-small', phone.length === 10 && !mobileOk(phone) ? 'text-destructive' : 'text-emerald-700')}>
                        {phone.length === 10 && !mobileOk(phone)
                          ? 'An Indian mobile starts with 6, 7, 8 or 9.'
                          : `✓ Listee customer · ${quote?.customer?.name}`}
                      </p>
                    )}
                  </div>
                )}
                {!addingToRunning && mode === 'delivery' && (
                  <Input className="h-10" value={address} placeholder="Delivery address *" aria-label="Delivery address" onChange={(e) => setAddress(e.target.value)} />
                )}
                {!addingToRunning && (noteOpen || note) && (
                  <Input
                    className="h-10"
                    value={note}
                    autoFocus={noteOpen && !note}
                    maxLength={300}
                    placeholder="Note for the kitchen"
                    aria-label="Note for the kitchen"
                    onChange={(e) => setNote(e.target.value)}
                    onBlur={() => !note && setNoteOpen(false)}
                  />
                )}
                {!addingToRunning && (
                  <div className="flex flex-wrap gap-1.5 empty:hidden">
                    {!isDineIn && !discountOpen && discNum <= 0 && can('discount') && (
                      <AddOn
                        label="Discount"
                        onClick={() => {
                          setDiscountOpen(true)
                          focus(discRef)
                        }}
                      />
                    )}
                    {!noteOpen && !note && <AddOn label="Kitchen note" onClick={() => setNoteOpen(true)} />}
                  </div>
                )}
              </div>

              {/* Always in sight: the total and the send buttons. On a phone or tablet
                  they are pinned above the bottom bar, so KOT / Cash / Collect never need a scroll. */}
              <div
                ref={actionsRef}
                className={cn(
                  'space-y-2 rounded-b-2xl border-t border-border bg-surface px-3 py-2.5',
                  !typing &&
                    'max-lg:fixed max-lg:inset-x-0 max-lg:bottom-[calc(4rem+env(safe-area-inset-bottom))] max-lg:z-30 max-lg:rounded-b-none max-lg:rounded-t-2xl max-lg:shadow-[0_-10px_24px_-14px_rgb(0_0_0/0.35)]',
                )}
              >
                <div className="flex items-baseline justify-between">
                  <span className="text-caption font-bold text-text-secondary">
                    {nothingNew ? 'Bill so far' : `${count} ${runningOrder ? 'new ' : ''}${count === 1 ? 'item' : 'items'}`}
                    {target?.name
                      ? ` · ${target.name}`
                      : !isDineIn
                        ? ` · ${SERVICE_LABELS[mode] ?? mode}`
                        : ''}
                  </span>
                  <span className="text-xl font-extrabold tabular-nums">
                    {money(nothingNew ? (runningOrder?.total ?? target?.addTo?.amount ?? 0) : total)}
                  </span>
                </div>
                {isDineIn || addingToRunning ? (
                  <div className="space-y-2">
                    {!nothingNew && (
                      <Button
                        ref={saveRef}
                        size="sm"
                        className="h-12 w-full bg-orange-500 text-body font-extrabold text-white hover:bg-orange-600"
                        disabled={!cart.length}
                        isLoading={saving}
                        onClick={() => void save(null)}
                        leftIcon={<ChefHat className="size-4" />}
                      >
                        {addingToRunning
                          ? `Add to ${target?.name ?? 'bill'} · KOT`
                          : 'KOT · send to kitchen'}{' '}
                        <Kbd>F9</Kbd>
                      </Button>
                    )}
                    {isDineIn && runningOrder && (
                      <div className="grid grid-cols-[1fr_1fr_auto] gap-2">
                        {runningOrder.billPrintedAt ? (
                          <Button
                            variant="success"
                            size="sm"
                            className="h-9 font-extrabold"
                            onClick={() => guard('settle_bills', () => setCollecting(runningOrder))}
                          >
                            ₹ Collect {money(runningOrder.amountDue ?? runningOrder.total)}
                          </Button>
                        ) : null}
                        <Button
                          size="sm"
                          variant={nothingNew && !runningOrder.billPrintedAt ? 'primary' : 'outline'}
                          className={cn('h-9', !runningOrder.billPrintedAt && 'col-span-2', nothingNew && 'font-extrabold')}
                          onClick={() => setBillFor(runningOrder)}
                          leftIcon={<ReceiptText className="size-4" />}
                        >
                          Final bill
                        </Button>
                        {can('cancel_orders') && (
                          <Button
                            size="sm"
                            variant="outline"
                            className="h-9 border-red-200 bg-red-50 px-2.5 text-red-600 hover:bg-red-100"
                            onClick={() => setCancelling(runningOrder)}
                            leftIcon={<XCircle className="size-4" />}
                          >
                            Cancel
                          </Button>
                        )}
                      </div>
                    )}
                    {!isDineIn && nothingNew && (
                      <Button
                        size="sm"
                        variant="outline"
                        className="h-10 w-full"
                        onClick={() => {
                          leaveBill()
                          setView('board')
                        }}
                        leftIcon={<ArrowLeft className="size-4" />}
                      >
                        Nothing to add · back to orders
                      </Button>
                    )}
                    {isDineIn && runningOrder?.billPrintedAt && (
                      <p className="text-center text-small font-bold text-emerald-700">
                        ✓ Bill printed — print again only if needed
                      </p>
                    )}
                  </div>
                ) : !can('settle_bills') ? (
                  // This person takes orders; someone else takes the money.
                  <Button
                    ref={saveRef}
                    size="sm"
                    className="h-12 w-full bg-orange-500 text-body font-extrabold text-white hover:bg-orange-600"
                    disabled={!cart.length}
                    isLoading={saving}
                    onClick={() => void save(null)}
                    leftIcon={<ChefHat className="size-4" />}
                  >
                    Save order · pay later <Kbd>F9</Kbd>
                  </Button>
                ) : (
                  <div className="space-y-2">
                    <div className="grid grid-cols-2 gap-2">
                      <Button
                        ref={saveRef}
                        size="sm"
                        className="h-10 bg-emerald-600 text-white hover:bg-emerald-700"
                        disabled={!cart.length}
                        isLoading={saving}
                        onClick={() => void save('cod')}
                        leftIcon={<Banknote className="size-4" />}
                      >
                        Cash <Kbd>F9</Kbd>
                      </Button>
                      <Button
                        size="sm"
                        className="h-10 bg-violet-600 text-white hover:bg-violet-700"
                        disabled={!cart.length}
                        isLoading={saving}
                        onClick={() => void save('upi')}
                        leftIcon={<Smartphone className="size-4" />}
                      >
                        UPI <Kbd>F10</Kbd>
                      </Button>
                    </div>
                    <div className="grid grid-cols-3 gap-2">
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 border-sky-200 bg-sky-50 px-2 text-sky-700 hover:bg-sky-100"
                        disabled={!cart.length || saving}
                        onClick={() => setPayOpen(true)}
                        leftIcon={<Split className="size-4" />}
                      >
                        Card / split
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 border-amber-200 bg-amber-50 px-2 text-amber-700 hover:bg-amber-100"
                        disabled={!cart.length || saving}
                        onClick={() => void save(null)}
                      >
                        Pay later
                      </Button>
                      <Button
                        variant="outline"
                        size="sm"
                        className="h-9 border-red-200 bg-red-50 px-2 text-red-600 hover:bg-red-100"
                        disabled={!cart.length || saving}
                        onClick={() => {
                          resetBill()
                          toast.info('Order cancelled')
                        }}
                        leftIcon={<XCircle className="size-4" />}
                      >
                        Cancel
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </aside>
          )}

          {/* Phone / tablet: Clear cart on the left, Next on the right (above the tab bar). */}
          {!wide && step === 'menu' && (
            <div className="fixed inset-x-0 bottom-[calc(4rem+env(safe-area-inset-bottom))] z-40 border-t border-border bg-surface/95 px-3 py-2.5 shadow-premium backdrop-blur">
              {cart.length === 0 && runningOrder ? (
                // Nothing to add: straight on to the running bill (final bill, collect, edit).
                <div className="mx-auto max-w-3xl">
                  <button
                    type="button"
                    onClick={() => {
                      setStep('review')
                      window.scrollTo({ top: 0 })
                    }}
                    className="flex h-12 w-full items-center justify-between gap-2 rounded-xl bg-emerald-600 px-4 text-white shadow-soft active:scale-[0.98]"
                  >
                    <span className="min-w-0 truncate text-left text-caption font-semibold">
                      {target?.name} bill ·{' '}
                      <span className="text-body font-extrabold">{money(runningOrder.total)}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-body font-extrabold">
                      Next <ArrowRight className="size-5" aria-hidden />
                    </span>
                  </button>
                </div>
              ) : cart.length === 0 ? (
                <p className="py-3 text-center text-body text-text-muted">Tap items to add them to the bill</p>
              ) : (
                <div className="mx-auto flex max-w-3xl items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => setClearAsk(true)}
                    className="inline-flex h-12 shrink-0 items-center gap-1.5 rounded-xl border border-red-200 bg-red-50 px-3.5 text-caption font-bold text-red-600 active:scale-95"
                  >
                    <Trash2 className="size-4" aria-hidden /> Clear cart
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setStep('review')
                      window.scrollTo({ top: 0 })
                    }}
                    className="inline-flex h-12 min-w-0 flex-1 items-center justify-between gap-2 rounded-xl bg-emerald-600 px-4 text-white shadow-soft active:scale-[0.98]"
                  >
                    <span className="min-w-0 truncate text-left text-caption font-semibold">
                      {count} {count === 1 ? 'item' : 'items'} ·{' '}
                      <span className="text-body font-extrabold">{money(localTotal)}</span>
                    </span>
                    <span className="inline-flex shrink-0 items-center gap-1 text-body font-extrabold">
                      Next <ArrowRight className="size-5" aria-hidden />
                    </span>
                  </button>
                </div>
              )}
            </div>
          )}
        </div>
      )}

      {/* A busy table: more on a running bill, or a new lettered bill. */}
      {choosing && (
        <BusyTableChoice
          table={choosing}
          orders={activeOrders ?? []}
          onClose={() => setChoosing(null)}
          onAddTo={(b) => {
            openBill({
              tableId: choosing.id,
              name: `${choosing.label}${b.bill ? `-${b.bill}` : ''}`,
              addTo: b,
            })
          }}
          onNew={() => {
            openBill({
              tableId: choosing.id,
              name: `${choosing.label}-${choosing.live.nextBill ?? 'B'}`,
              addTo: null,
            })
          }}
          onCollect={(o) => {
            setChoosing(null)
            setCollecting(o)
          }}
          onCancel={(o) => {
            setChoosing(null)
            setCancelling(o)
          }}
        />
      )}

      {joinOpen && target?.tableId && (
        <JoinTablesDialog
          tables={tables}
          hostTableId={target.tableId}
          billId={target.addTo?.id ?? null}
          joinedIds={joinedNow.map((t) => t.id)}
          onClose={() => setJoinOpen(false)}
          onSave={saveJoin}
          onMerge={mergeHere}
        />
      )}

      {billFor && (
        <FinalBillDialog
          order={billFor}
          onClose={() => {
            setBillFor(null)
            void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
          }}
        />
      )}
      {editing && (
        <EditOrderDialog
          order={editing}
          onCancelled={(o) => {
            if (target?.addTo?.id === o.id) resetBill()
          }}
          onClose={() => {
            setEditing(null)
            void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
          }}
        />
      )}
      <PaymentDialog
        open={payOpen}
        amount={total}
        busy={saving}
        phone={phone}
        name={name}
        onClose={() => setPayOpen(false)}
        onConfirm={(payment) => void save(null, payment)}
      />
      <PaymentDialog
        open={!!collecting}
        amount={collecting ? (collecting.amountDue ?? collecting.total) : 0}
        busy={setStatus.isPending}
        phone={collecting?.deliveryPhone}
        name={collecting?.customerName}
        billRef={collecting?.invoiceNo ?? collecting?.token}
        onClose={() => setCollecting(null)}
        onConfirm={(payment) => {
          const o = collecting
          if (!o) return
          setStatus.mutate(
            { id: o.id, status: 'paid', payment },
            {
              onSuccess: (paidOrder) => {
                toast.success(`${o.tableLabel ? `Table ${o.tableLabel}` : `#${o.token}`} paid`)
                setCollecting(null)
                if (target?.addTo?.id === o.id) resetBill()
                void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
                printPaid({ ...paidOrder, billPrintedAt: paidOrder.billPrintedAt ?? o.billPrintedAt })
              },
              onError: fail,
            },
          )
        }}
      />
      {cancelling && (
        <CancelOrderDialog
          order={cancelling}
          open
          busy={setStatus.isPending}
          onClose={() => setCancelling(null)}
          onConfirm={(reason) => {
            const o = cancelling
            setStatus.mutate(
              { id: o.id, status: 'cancelled', reason },
              {
                onSuccess: () => {
                  toast.success(`${o.tableLabel ? `Table ${o.tableLabel}` : `#${o.token}`} cancelled`)
                  setCancelling(null)
                  if (target?.addTo?.id === o.id) resetBill()
                  void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
                },
                onError: fail,
              },
            )
          }}
        />
      )}
      <Dialog open={clearAsk} onOpenChange={(o) => !o && setClearAsk(false)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Clear the cart?</DialogTitle>
            <DialogDescription>
              All {count} {count === 1 ? 'item' : 'items'} ({money(localTotal)}) will be taken off.
              Nothing has been sent yet.
            </DialogDescription>
          </DialogHeader>
          <DialogFooter className="grid grid-cols-2 gap-2 sm:flex">
            <Button variant="outline" onClick={() => setClearAsk(false)}>
              Keep items
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              leftIcon={<Trash2 className="size-4" />}
              onClick={() => {
                setCart([])
                setClearAsk(false)
                toast.info('Cart cleared')
              }}
            >
              Yes, clear
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
      <OptionsDialog
        product={picking?.product ?? null}
        quantity={picking?.quantity}
        variant={picking?.variant}
        onClose={() => {
          setPicking(null)
          if (wide) focus(itemRef)
        }}
        onAdd={(line) => {
          add(line)
          setPicking(null)
          if (wide) focus(itemRef)
        }}
      />
    </div>
  )
}

/* ------------------------------------------------------------- table board */

/** Box colours: blank, with the kitchen, eating, bill printed, booked. */
const LOOK = {
  free: {
    box: 'border-dashed border-slate-300 bg-surface text-foreground hover:border-slate-500 hover:bg-slate-50',
    dot: 'bg-slate-300',
    label: 'Blank',
  },
  kot: {
    box: 'border-amber-300 bg-amber-100 text-amber-950 hover:border-amber-500',
    dot: 'bg-amber-400',
    label: 'KOT running',
  },
  running: {
    box: 'border-sky-300 bg-sky-100 text-sky-950 hover:border-sky-500',
    dot: 'bg-sky-400',
    label: 'Eating',
  },
  printed: {
    box: 'border-emerald-300 bg-emerald-100 text-emerald-950 hover:border-emerald-500',
    dot: 'bg-emerald-500',
    label: 'Bill printed',
  },
  booked: {
    box: 'border-violet-300 bg-violet-50 text-violet-950 hover:border-violet-500',
    dot: 'bg-violet-400',
    label: 'Booked',
  },
} as const
type Look = keyof typeof LOOK

function lookOf(t: LiveTable): Look {
  if (t.live.state === 'booked') return 'booked'
  if (t.live.state !== 'busy') return 'free'
  return t.live.stage ?? 'running'
}

function TableBoard({
  canAddTable,
  tables,
  areas,
  inputRef,
  onOpen,
  onBillPrint,
  onCollect,
  onOpenBill,
  onNewBill,
  onAccept,
  onReject,
}: {
  tables: LiveTable[]
  areas: { id: string; name: string }[]
  inputRef: RefObject<HTMLInputElement | null>
  onOpen: (t: LiveTable) => void
  /** 🖨 the final bill of one party. */
  onBillPrint: (t: LiveTable, b: TableBill) => void
  /** Adding tables is the owner's. */
  canAddTable: boolean
  /** ₹ Collect: the bill is out, take the money. */
  onCollect: (t: LiveTable, b: TableBill) => void
  /** Straight into one party's bill on a shared table (T5-A). */
  onOpenBill: (t: LiveTable, b: TableBill) => void
  /** A new party on this table (T5-B). */
  onNewBill: (t: LiveTable) => void
  /** A table-QR order: accept it (the kitchen starts) or turn it down. */
  onAccept: (t: LiveTable, b: TableBill) => void
  onReject: (t: LiveTable, b: TableBill) => void
}) {
  const [typed, setTyped] = useState('')
  const [area, setArea] = useState<string>('all')
  // How the tables look: each shop picks (saved on this device).
  const [design, setDesign] = useState<BoardDesign>(loadDesign)
  function pickDesign(d: BoardDesign) {
    setDesign(d)
    try {
      localStorage.setItem(DESIGN_KEY, d)
    } catch {
      // Private mode: this visit only.
    }
  }
  const areaName = new Map(areas.map((a) => [a.id, a.name]))
  const areaOf = (t: LiveTable) => (t.areaId && areaName.get(t.areaId)) || 'Other'
  // Areas in the floor plan's order.
  const usedAreas = [...new Set([...areas.map((a) => a.name), 'Other'])].filter((n) =>
    tables.some((t) => areaOf(t) === n),
  )
  const shownAreas = area === 'all' ? usedAreas : [area]
  const match = findTable(tables, typed)
  const counts = Object.fromEntries(
    (Object.keys(LOOK) as Look[]).map((k) => [k, tables.filter((t) => lookOf(t) === k).length]),
  ) as Record<Look, number>

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center gap-3">
        <div className="relative w-full sm:max-w-xs">
          <Input
            ref={inputRef}
            value={typed}
            inputMode="numeric"
            autoComplete="off"
            placeholder="Table number, then Enter"
            className="h-11 pl-4 text-body-lg font-bold"
            aria-label="Table number"
            onChange={(e) => setTyped(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                if (match) {
                  setTyped('')
                  onOpen(match)
                } else if (typed.trim()) toast.error(`No table “${typed.trim()}”`)
              }
            }}
          />
          {typed && (
            <span
              className={cn(
                'absolute right-3 top-1/2 -translate-y-1/2 text-caption font-bold',
                match ? 'text-emerald-600' : 'text-destructive',
              )}
            >
              {match ? `→ ${match.label}` : 'not found'}
            </span>
          )}
        </div>
        <div
          role="radiogroup"
          aria-label="Table design"
          className="inline-flex rounded-xl bg-surface-muted p-1 sm:ml-auto"
        >
          {DESIGNS.map((d) => (
            <button
              key={d.id}
              type="button"
              role="radio"
              aria-checked={design === d.id}
              onClick={() => pickDesign(d.id)}
              title={d.hint}
              className={cn(
                'rounded-lg px-3 py-1.5 text-caption font-bold transition',
                design === d.id
                  ? 'bg-surface text-primary shadow-sm'
                  : 'text-text-secondary hover:text-foreground',
              )}
            >
              {d.label}
            </button>
          ))}
        </div>
        {/* More tables are added in Settings (Tables & service). */}
        {canAddTable && (
          <Link
            to={`${ROUTES.owner.tables}?add=1`}
            className="inline-flex items-center gap-1.5 rounded-xl border border-dashed border-border px-3 py-2 text-caption font-bold text-text-secondary hover:border-primary hover:text-primary"
          >
            <Plus className="size-4" aria-hidden /> Add table
          </Link>
        )}
      </div>

      <div className="flex flex-wrap items-center gap-1.5 text-caption font-semibold">
        {tables.some((t) => t.live.bills?.some((b) => b.status === 'placed')) && (
          <Legend
            tone="bg-destructive"
            label={`New · accept · ${tables.filter((t) => t.live.bills?.some((b) => b.status === 'placed')).length}`}
          />
        )}
        {(Object.keys(LOOK) as Look[])
          .filter((k) => k !== 'booked' || counts.booked > 0)
          .map((k) => (
            <Legend key={k} tone={LOOK[k].dot} label={`${LOOK[k].label} · ${counts[k]}`} />
          ))}
      </div>

      {usedAreas.length > 1 && (
        <div className="flex flex-wrap gap-1.5">
          {['all', ...usedAreas].map((a) => (
            <button
              key={a}
              type="button"
              onClick={() => setArea(a)}
              className={cn(
                'rounded-full border px-3.5 py-1.5 text-caption font-bold',
                area === a
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border text-text-secondary',
              )}
            >
              {a === 'all' ? 'All areas' : a}
            </button>
          ))}
        </div>
      )}

      {shownAreas.map((an) => (
        <div key={an} className="space-y-2">
          {usedAreas.length > 1 && (
            <h2 className="text-caption font-extrabold uppercase tracking-wide text-primary">
              {an}
            </h2>
          )}
          <div className="flex flex-wrap items-start gap-x-3 gap-y-5 sm:gap-x-4">
            {tables
              .filter((t) => areaOf(t) === an)
              .map((t) => {
                const Board = design === 'round' ? TableRound : TableTree
                return (
                  <Board
                    key={t.id}
                    t={t}
                    highlight={match?.id === t.id}
                    onOpen={() => onOpen(t)}
                    onOpenBill={(b) => onOpenBill(t, b)}
                    onNewBill={() => onNewBill(t)}
                    onAccept={(b) => onAccept(t, b)}
                    onReject={(b) => onReject(t, b)}
                    onBillPrint={(b) => onBillPrint(t, b)}
                    onCollect={(b) => onCollect(t, b)}
                  />
                )
              })}
          </div>
        </div>
      ))}
    </section>
  )
}

const NODE_LOOK: Record<TableStage, string> = {
  kot: 'border-amber-400 bg-amber-50',
  running: 'border-sky-400 bg-sky-50',
  printed: 'border-emerald-500 bg-emerald-50',
}
const NODE_NOTE: Record<TableStage, string> = {
  kot: 'In kitchen',
  running: 'Eating',
  printed: 'Bill printed',
}

/**
 * One table: the table on top, and under it — joined by lines — a box for
 * each party's bill (name, amount, final bill / ₹ collect) and a + for one more.
 */
function TableTree({
  t,
  highlight,
  onOpen,
  onOpenBill,
  onNewBill,
  onBillPrint,
  onCollect,
}: {
  t: LiveTable
  highlight: boolean
  onOpen: () => void
  onOpenBill: (b: TableBill) => void
  onNewBill: () => void
  /** Design 2 only (one party's box). */
  onAccept?: (b: TableBill) => void
  onReject?: (b: TableBill) => void
  onBillPrint: (b: TableBill) => void
  onCollect: (b: TableBill) => void
}) {
  const look = lookOf(t)
  const bills = t.live.bills ?? []
  const total = bills.reduce((n, b) => n + b.amount, 0)
  // How long each party has been sitting: "5 min", ticking every 30 seconds.
  const now = useNow(bills.length > 0, 30_000)

  const head = (
    <button
      type="button"
      onClick={onOpen}
      className={cn(
        'flex flex-col items-center justify-center gap-0.5 rounded-2xl border-2 p-2 text-center transition',
        bills.length ? 'min-h-16 w-28' : 'min-h-24 w-[6.5rem] sm:w-28',
        LOOK[look].box,
        t.live.joinedTo && 'border-dashed',
        highlight && 'ring-4 ring-primary/40',
      )}
    >
      <span className="text-lg font-black leading-none">{t.label}</span>
      {t.live.joinedTo ? (
        <>
          <span className="text-small font-bold tabular-nums">{money(t.live.joinedTo.amount)}</span>
          <span className="inline-flex items-center gap-0.5 text-[10px] font-extrabold">
            <Link2 className="size-3" aria-hidden /> with {t.live.joinedTo.name}
          </span>
        </>
      ) : bills.length > 0 ? (
        <span className="text-small font-bold tabular-nums">{money(total)}</span>
      ) : t.live.state === 'busy' ? (
        <span className="text-[11px] font-bold opacity-75">
          {t.live.name ? `Seated · ${t.live.name}` : 'Seated'}
        </span>
      ) : look === 'booked' ? (
        <span className="text-[11px] font-bold">
          {clock(t.live.time)}
          {t.live.name && (
            <span className="block max-w-24 truncate font-semibold opacity-75">{t.live.name}</span>
          )}
        </span>
      ) : t.capacity ? (
        <span className="text-[11px] font-semibold text-text-muted">{t.capacity} seats</span>
      ) : null}
    </button>
  )
  if (bills.length === 0) return head

  return (
    // Wider than the screen (many parties): it scrolls sideways instead of being cut.
    <div className="max-w-full overflow-x-auto pb-1">
      <div className="mx-auto flex w-max flex-col items-center">
        {head}
        {/* the line down from the table */}
        <span className="h-3 w-px bg-slate-300" aria-hidden />
        <div className="relative flex gap-2 pt-3">
          {/* the line across, from the first box's middle to the last's */}
          <span className="absolute left-14 right-14 top-0 h-px bg-slate-300" aria-hidden />
          {bills.map((b) => {
            const stage = b.printed ? 'printed' : (b.stage ?? 'running')
            return (
              <div
                key={b.id}
                className={cn(
                  'relative w-28 shrink-0 rounded-xl border-2 text-left',
                  NODE_LOOK[stage],
                )}
              >
                <span className="absolute -top-3 left-1/2 h-3 w-px bg-slate-300" aria-hidden />
                <button
                  type="button"
                  onClick={() => onOpenBill(b)}
                  className="block w-full px-2 pb-1 pt-1.5 text-left"
                  title={`Open ${t.label}-${b.bill ?? ''}`}
                >
                  <span className="flex items-center gap-1">
                    <span className="text-small font-black">
                      {t.label}-{b.bill ?? '•'}
                    </span>
                    {b.tag && (
                      <span className="min-w-0 truncate rounded bg-white/80 px-1 text-[10px] font-bold text-text-secondary">
                        {b.tag}
                      </span>
                    )}
                  </span>
                  <span className="block truncate text-[11px] font-semibold text-text-secondary">
                    {b.name || 'Guest'}
                  </span>
                  {!!b.joined?.length && (
                    <span className="flex items-center gap-0.5 truncate text-[10px] font-extrabold text-primary">
                      <Link2 className="size-3 shrink-0" aria-hidden /> + {b.joined.join(' + ')}
                    </span>
                  )}
                  <span className="block text-caption font-extrabold tabular-nums">
                    {money(b.amount)}
                  </span>
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-text-muted">
                    {stage === 'printed' ? '✓ Bill printed' : NODE_NOTE[stage]}
                    {b.since ? ` · ${sinceShort(b.since, now)}` : ''}
                  </span>
                </button>
                <div className="px-1.5 pb-1.5">
                  {stage === 'printed' ? (
                    <button
                      type="button"
                      onClick={() => onCollect(b)}
                      className="w-full rounded-lg bg-emerald-600 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                    >
                      ₹ Collect
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => onBillPrint(b)}
                      className="flex w-full items-center justify-center gap-1 rounded-lg border border-border bg-surface py-1 text-[11px] font-bold hover:border-primary hover:text-primary"
                    >
                      <Printer className="size-3" aria-hidden /> Final bill
                    </button>
                  )}
                </div>
              </div>
            )
          })}
          <div className="relative w-28 shrink-0">
            <span className="absolute -top-3 left-1/2 h-3 w-px bg-slate-300" aria-hidden />
            <button
              type="button"
              onClick={onNewBill}
              title={`New party on ${t.label} (${t.label}-${t.live.nextBill ?? 'B'})`}
              className="flex min-h-16 w-full flex-col items-center justify-center rounded-xl border-2 border-dashed border-slate-300 bg-surface text-text-secondary hover:border-primary hover:text-primary"
            >
              <Plus className="size-5" aria-hidden />
              <span className="text-[11px] font-bold">
                {t.label}-{t.live.nextBill ?? 'B'}
              </span>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}

type BoardDesign = 'tree' | 'round'
const DESIGN_KEY = 'listee.quickOrder.design'
const DESIGNS: { id: BoardDesign; label: string; hint: string }[] = [
  { id: 'tree', label: 'Design 1', hint: 'Table on top, parties joined below by lines' },
  { id: 'round', label: 'Design 2', hint: 'Table card with a big round circle for each party' },
]
function loadDesign(): BoardDesign {
  try {
    return localStorage.getItem(DESIGN_KEY) === 'tree' ? 'tree' : 'round'
  } catch {
    return 'round'
  }
}

const CIRCLE: Record<TableStage, string> = {
  kot: 'border-amber-400 bg-amber-50 text-amber-950',
  running: 'border-sky-400 bg-sky-50 text-sky-950',
  printed: 'border-emerald-500 bg-emerald-50 text-emerald-950',
}

/**
 * Design 2: a table card, and inside it a big round circle for each party
 * (A, B…) — easy to tell apart and to tap — and a dashed + for one more.
 * Free, booked and joined tables look the same as in Design 1.
 */
function TableRound(props: {
  t: LiveTable
  highlight: boolean
  onOpen: () => void
  onOpenBill: (b: TableBill) => void
  onNewBill: () => void
  onAccept: (b: TableBill) => void
  onReject: (b: TableBill) => void
  onBillPrint: (b: TableBill) => void
  onCollect: (b: TableBill) => void
}) {
  const { t, highlight, onOpen, onOpenBill, onNewBill, onBillPrint, onCollect, onAccept } = props
  const bills = t.live.bills ?? []
  const now = useNow(bills.length > 0, 30_000)
  if (bills.length === 0) return <TableTree {...props} />
  // One party: the table is one box. A second bill (T5-B) starts from the
  // bill screen's "New bill on this table"; then the parties show as circles.
  if (bills.length === 1) return <TableBox {...props} bill={bills[0]} now={now} />
  const look = lookOf(t)
  const total = bills.reduce((n, b) => n + b.amount, 0)

  return (
    <div
      className={cn(
        'max-w-full overflow-x-auto rounded-2xl border-2 bg-surface p-2.5 shadow-soft sm:p-3',
        LOOK[look].box.split(' ').filter((c) => c.startsWith('border-'))[0],
        highlight && 'ring-4 ring-primary/40',
      )}
    >
      <button
        type="button"
        onClick={onOpen}
        className="mb-2.5 flex w-full items-baseline justify-between gap-3 rounded-lg px-1 text-left"
        title={`Table ${t.label}`}
      >
        <span className="flex items-center gap-2">
          <span className={cn('size-2.5 rounded-full', LOOK[look].dot)} aria-hidden />
          <span className="text-xl font-black leading-none">{t.label}</span>
        </span>
        <span className="text-body font-extrabold tabular-nums">{money(total)}</span>
      </button>
      <div className="flex w-max gap-2.5 sm:gap-3">
        {bills.map((b) => {
          const stage = b.printed ? 'printed' : (b.stage ?? 'running')
          return (
            <div key={b.id} className="flex w-24 flex-col items-center gap-1.5 sm:w-28">
              <button
                type="button"
                onClick={() => onOpenBill(b)}
                title={`Open ${t.label}-${b.bill ?? ''}`}
                className={cn(
                  'flex size-24 flex-col items-center justify-center rounded-full border-4 px-2 text-center shadow-sm transition hover:scale-[1.03] sm:size-28',
                  CIRCLE[stage],
                )}
              >
                <span className="text-2xl font-black leading-none">{b.bill ?? '•'}</span>
                <span className="mt-0.5 text-caption font-extrabold tabular-nums">
                  {money(b.amount)}
                </span>
                <span className="w-full truncate text-[11px] font-semibold opacity-80">
                  {b.name || 'Guest'}
                </span>
                <span className="text-[10px] font-bold uppercase opacity-70">
                  {b.status === 'placed' ? 'New' : stage === 'printed' ? '✓ Printed' : NODE_NOTE[stage]}
                  {b.channel && b.channel !== 'counter' ? ` · ${CHANNEL_META[b.channel].label}` : ''}
                </span>
              </button>
              <span className="flex max-w-full flex-wrap justify-center gap-1 text-[10px] font-bold">
                {b.since && (
                  <span className="rounded bg-surface-muted px-1 text-text-secondary">
                    {sinceShort(b.since, now)}
                  </span>
                )}
                {b.tag && (
                  <span className="max-w-full truncate rounded bg-surface-muted px-1 text-text-secondary">
                    {b.tag}
                  </span>
                )}
                {!!b.joined?.length && (
                  <span className="inline-flex items-center gap-0.5 rounded bg-primary/10 px-1 text-primary">
                    <Link2 className="size-3" aria-hidden /> {b.joined.join('+')}
                  </span>
                )}
              </span>
              {b.status === 'placed' ? (
                <button
                  type="button"
                  onClick={() => onAccept(b)}
                  className="w-full rounded-lg bg-emerald-600 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                >
                  Accept
                </button>
              ) : stage === 'printed' ? (
                <button
                  type="button"
                  onClick={() => onCollect(b)}
                  className="w-full rounded-lg bg-emerald-600 py-1 text-[11px] font-extrabold text-white hover:bg-emerald-700"
                >
                  ₹ Collect
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => onBillPrint(b)}
                  className="flex w-full items-center justify-center gap-1 rounded-lg border border-border bg-surface py-1 text-[11px] font-bold hover:border-primary hover:text-primary"
                >
                  <Printer className="size-3" aria-hidden /> Final bill
                </button>
              )}
            </div>
          )
        })}
        <div className="flex w-24 flex-col items-center sm:w-28">
          <button
            type="button"
            onClick={onNewBill}
            title={`New party on ${t.label} (${t.label}-${t.live.nextBill ?? 'B'})`}
            className="flex size-24 flex-col items-center justify-center rounded-full border-4 border-dashed border-slate-300 bg-surface text-text-secondary transition hover:border-primary hover:text-primary sm:size-28"
          >
            <Plus className="size-7" aria-hidden />
            <span className="text-caption font-extrabold">{t.live.nextBill ?? 'B'}</span>
          </button>
        </div>
      </div>
    </div>
  )
}

/**
 * Design 2, one party at the table: a single box — table, who, how long, the
 * amount — with Edit and Final bill (₹ Collect once the bill is out). Tapping
 * the box opens the bill to add more food.
 */
function TableBox({
  t,
  bill: b,
  now,
  highlight,
  onOpenBill,
  onAccept,
  onReject,
  onBillPrint,
  onCollect,
}: {
  t: LiveTable
  bill: TableBill
  now: number
  highlight: boolean
  onOpenBill: (b: TableBill) => void
  onAccept: (b: TableBill) => void
  onReject: (b: TableBill) => void
  onBillPrint: (b: TableBill) => void
  onCollect: (b: TableBill) => void
}) {
  const stage: TableStage = b.printed ? 'printed' : (b.stage ?? 'running')
  // Ordered from the table's QR: nothing goes to the kitchen until it is accepted.
  const isNew = b.status === 'placed'
  return (
    <motion.div
      layout
      initial={{ opacity: 0, scale: 0.96 }}
      animate={{ opacity: 1, scale: 1 }}
      className={cn(
        'flex w-44 flex-col overflow-hidden rounded-2xl border-2 shadow-soft sm:w-48',
        isNew ? 'border-destructive bg-destructive-soft text-foreground ring-4 ring-destructive/10' : CIRCLE[stage],
        highlight && 'ring-4 ring-primary/40',
      )}
    >
      <button
        type="button"
        onClick={() => onOpenBill(b)}
        title={`Open ${t.label} to add food`}
        className="flex flex-1 flex-col gap-1 px-3 pb-2 pt-2.5 text-left transition hover:bg-white/40"
      >
        <span className="flex items-center justify-between gap-2">
          <span className="text-2xl font-black leading-none">{t.label}</span>
          <span className={cn('rounded-md px-1.5 py-0.5 text-[10px] font-extrabold uppercase', isNew ? 'animate-pulse bg-destructive text-white' : 'bg-white/70')}>
            {isNew ? 'New · accept' : stage === 'printed' ? '✓ Bill out' : NODE_NOTE[stage]}
          </span>
        </span>
        {b.channel && (
          <span className={cn('self-start rounded-full px-1.5 py-px text-[10px] font-extrabold uppercase tracking-wide', CHANNEL_META[b.channel].className)}>
            {CHANNEL_META[b.channel].label}
          </span>
        )}
        <span className="truncate text-caption font-semibold opacity-80">
          {b.name || 'Guest'}
          {b.tag ? ` · ${b.tag}` : ''}
        </span>
        <span className="flex items-baseline justify-between gap-2">
          <span className="text-title font-black tabular-nums">{money(b.amount)}</span>
          {b.since && (
            <span className="text-[11px] font-bold opacity-70">{sinceShort(b.since, now)}</span>
          )}
        </span>
        {!!b.joined?.length && (
          <span className="inline-flex items-center gap-0.5 self-start rounded bg-primary/10 px-1 text-[10px] font-bold text-primary">
            <Link2 className="size-3" aria-hidden /> {b.joined.join('+')}
          </span>
        )}
      </button>
      {isNew ? (
        <div className="grid grid-cols-2 gap-1.5 border-t border-black/5 bg-white/60 p-1.5">
          <button
            type="button"
            onClick={() => onReject(b)}
            className="h-8 rounded-lg border border-red-200 bg-surface text-[12px] font-bold text-red-700 hover:bg-red-50"
          >
            Reject
          </button>
          <button
            type="button"
            onClick={() => onAccept(b)}
            className="h-8 rounded-lg bg-emerald-600 text-[12px] font-extrabold text-white hover:bg-emerald-700"
          >
            Accept
          </button>
        </div>
      ) : (
      <div className="grid grid-cols-2 gap-1.5 border-t border-black/5 bg-white/60 p-1.5">
        <button
          type="button"
          onClick={() => onOpenBill(b)}
          className="flex h-8 items-center justify-center gap-1 rounded-lg border border-border bg-surface text-[12px] font-bold text-foreground hover:border-primary hover:text-primary"
        >
          <Pencil className="size-3.5" aria-hidden /> Edit
        </button>
        {stage === 'printed' ? (
          <button
            type="button"
            onClick={() => onCollect(b)}
            className="h-8 rounded-lg bg-emerald-600 text-[12px] font-extrabold text-white hover:bg-emerald-700"
          >
            ₹ Collect
          </button>
        ) : (
          <button
            type="button"
            onClick={() => onBillPrint(b)}
            className="flex h-8 items-center justify-center gap-1 rounded-lg bg-primary text-[12px] font-extrabold text-primary-foreground hover:bg-primary/90"
          >
            <Printer className="size-3.5" aria-hidden /> Final bill
          </button>
        )}
      </div>
      )}
    </motion.div>
  )
}

/** "Just now", "5 min", "1 h 10 min" since the party sat down. */
function sinceShort(iso: string, now: number): string {
  const min = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000))
  if (min < 1) return 'just now'
  if (min < 60) return `${min} min`
  const h = Math.floor(min / 60)
  return min % 60 ? `${h} h ${min % 60} min` : `${h} h`
}

/** An optional label for this party at the table ("Seat 2"): a button until used. */
function TagField({ initial, onSave }: { initial: string; onSave: (v: string) => void }) {
  const [open, setOpen] = useState(!!initial)
  const [v, setV] = useState(initial)
  if (!open) {
    return (
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="ml-auto inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-2.5 py-1 text-small font-semibold text-text-secondary hover:border-primary hover:text-primary"
      >
        <Plus className="size-3.5" aria-hidden /> Label
      </button>
    )
  }
  return (
    <Input
      autoFocus={!initial}
      value={v}
      maxLength={30}
      aria-label="Label for this party (optional)"
      className="ml-auto h-8 w-36 text-small"
      onChange={(e) => setV(e.target.value)}
      onBlur={() => v.trim() !== initial && onSave(v.trim())}
      onKeyDown={(e) => {
        if (e.key === 'Enter') {
          e.preventDefault()
          ;(e.target as HTMLInputElement).blur()
        }
      }}
    />
  )
}

/** "🔗 Join table" and the tables already joined (tap ✕ to take one off). */
function JoinedChips({
  joined,
  onOpen,
  onRemove,
}: {
  joined: LiveTable[]
  onOpen: () => void
  onRemove: (t: LiveTable) => void
}) {
  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      {joined.map((t) => (
        <span
          key={t.id}
          className="inline-flex items-center gap-1 rounded-lg bg-primary/10 py-1 pl-2 pr-1 text-small font-bold text-primary"
        >
          <Link2 className="size-3.5" aria-hidden /> {t.label}
          <button
            type="button"
            onClick={() => onRemove(t)}
            className="grid size-5 place-items-center rounded-md hover:bg-primary/15"
            aria-label={`Take ${t.label} off this bill`}
            title={`Take ${t.label} off this bill`}
          >
            ×
          </button>
        </span>
      ))}
      <button
        type="button"
        onClick={onOpen}
        className="inline-flex items-center gap-1 rounded-lg border border-dashed border-border px-2.5 py-1 text-small font-semibold text-text-secondary hover:border-primary hover:text-primary"
      >
        <Link2 className="size-3.5" aria-hidden /> Join table
      </button>
    </span>
  )
}

/**
 * Same party on more tables. Tap a free table to join it to this bill; a
 * table with its own bill can bring that bill in. One bill, one payment.
 */
function JoinTablesDialog({
  tables,
  hostTableId,
  billId,
  joinedIds,
  onClose,
  onSave,
  onMerge,
}: {
  tables: LiveTable[]
  hostTableId: string
  /** The running bill, or null for a bill not sent yet. */
  billId: string | null
  joinedIds: string[]
  onClose: () => void
  onSave: (ids: string[]) => void
  onMerge: (t: LiveTable, b: TableBill) => void
}) {
  const [sure, setSure] = useState<string | null>(null)
  const others = tables.filter((t) => t.id !== hostTableId)
  const pickable = others.filter((t) => joinedIds.includes(t.id) || t.live.state === 'free')
  const withBills = others.filter(
    (t) => !t.live.joinedTo && (t.live.bills?.length ?? 0) > 0 && !joinedIds.includes(t.id),
  )
  const host = tables.find((t) => t.id === hostTableId)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] max-w-lg overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Same party on more tables?</DialogTitle>
          <DialogDescription>
            Tap the tables they are sitting at. Everything goes on one bill
            {host ? ` with ${host.label}` : ''}, paid once.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-2">
          <p className="text-caption font-bold text-text-secondary">
            Free tables · tap to join, tap again to remove
          </p>
          {pickable.length === 0 ? (
            <p className="rounded-xl bg-surface-muted p-3 text-caption text-text-secondary">
              No free table right now.
            </p>
          ) : (
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
              {pickable.map((t) => {
                const on = joinedIds.includes(t.id)
                return (
                  <button
                    key={t.id}
                    type="button"
                    aria-pressed={on}
                    onClick={() =>
                      onSave(on ? joinedIds.filter((x) => x !== t.id) : [...joinedIds, t.id])
                    }
                    className={cn(
                      'flex min-h-16 flex-col items-center justify-center rounded-xl border-2 p-2 transition',
                      on
                        ? 'border-primary bg-primary/10 text-primary'
                        : 'border-emerald-300 bg-emerald-50 text-emerald-900 hover:border-primary',
                    )}
                  >
                    <span className="text-body-lg font-black leading-none">{t.label}</span>
                    <span className="mt-1 text-[11px] font-bold">{on ? '✓ Joined' : 'Free'}</span>
                  </button>
                )
              })}
            </div>
          )}
        </div>

        {withBills.length > 0 && (
          <div className="space-y-2">
            <p className="text-caption font-bold text-text-secondary">Tables with their own bill</p>
            {billId === null ? (
              <p className="rounded-xl bg-surface-muted p-3 text-caption text-text-secondary">
                Send this KOT first. Then you can add those bills into this one.
              </p>
            ) : (
              <div className="space-y-1.5">
                {withBills.flatMap((t) =>
                  (t.live.bills ?? []).map((b) => (
                    <div
                      key={b.id}
                      className="flex flex-wrap items-center gap-2 rounded-xl border border-border p-2.5"
                    >
                      <span className="text-body font-black">
                        {t.label}-{b.bill ?? '•'}
                      </span>
                      <span className="min-w-0 flex-1 truncate text-caption text-text-secondary">
                        {b.name || 'Guest'} · {money(b.amount)}
                      </span>
                      <Button
                        size="sm"
                        variant={sure === b.id ? 'primary' : 'outline'}
                        onClick={() => {
                          if (sure !== b.id) return setSure(b.id)
                          setSure(null)
                          onMerge(t, b)
                        }}
                      >
                        {sure === b.id ? 'Tap again to add' : 'Add its bill here'}
                      </Button>
                    </div>
                  )),
                )}
              </div>
            )}
          </div>
        )}

        <Button className="w-full" onClick={onClose}>
          Done
        </Button>
      </DialogContent>
    </Dialog>
  )
}

/** The tables screen's call-out for a table QR order: what was ordered, Accept or Reject. */
function NewTableOrder({
  order,
  more,
  busy,
  onAccept,
  onReject,
}: {
  order: Order
  more: number
  busy: boolean
  onAccept: () => void
  onReject: () => void
}) {
  const items = order.items.map((i) => `${i.name} ×${i.quantity}`).join(', ')
  return (
    <motion.div
      role="status"
      initial={{ opacity: 0, y: 24 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 24 }}
      className="fixed bottom-[calc(5rem+env(safe-area-inset-bottom))] left-4 right-4 z-30 space-y-2.5 rounded-2xl border-2 border-destructive bg-surface p-4 shadow-xl sm:left-auto sm:w-96 lg:bottom-6 lg:right-6"
    >
      <p className="flex items-center gap-2">
        <span className="grid size-8 place-items-center rounded-xl bg-destructive-soft text-destructive">
          <BellRing className="size-4" aria-hidden />
        </span>
        <span className="flex-1 text-body font-extrabold text-foreground">
          {order.tableLabel ?? 'Table'} · new table QR order
        </span>
        {more > 0 && <span className="rounded-full bg-destructive px-2 text-[11px] font-black text-white">+{more}</span>}
      </p>
      <p className="line-clamp-2 text-caption text-text-secondary">
        {items} · <b className="text-foreground">{money(order.total)}</b>
      </p>
      <div className="flex gap-2">
        <Button variant="outline" className="border-destructive/40 text-destructive" onClick={onReject} disabled={busy}>
          Reject
        </Button>
        <Button className="flex-1 font-extrabold" leftIcon={<Check className="size-4" />} onClick={onAccept} disabled={busy}>
          Accept
        </Button>
      </div>
    </motion.div>
  )
}

function Legend({ tone, label }: { tone: string; label: string }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full bg-surface-muted px-2.5 py-1">
      <span className={cn('size-2.5 rounded-full', tone)} aria-hidden />
      {label}
    </span>
  )
}

/* -------------------------------------------------------- busy table choice */

function BusyTableChoice({
  table,
  orders,
  onClose,
  onAddTo,
  onNew,
  onCollect,
  onCancel,
}: {
  table: LiveTable
  orders: Order[]
  onClose: () => void
  onAddTo: (b: TableBill) => void
  onNew: () => void
  onCollect: (o: Order) => void
  onCancel: (o: Order) => void
}) {
  const bills = table.live.bills ?? []
  const next = `${table.label}-${table.live.nextBill ?? 'B'}`
  const newRef = useRef<HTMLButtonElement>(null)
  useEffect(() => newRef.current?.focus(), [])

  return (
    <div
      className="fixed inset-0 z-50 grid place-items-center bg-black/40 p-4"
      onClick={onClose}
      role="presentation"
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label={`Table ${table.label} is busy`}
        className="w-full max-w-lg space-y-4 rounded-3xl bg-surface p-5 shadow-premium"
        onClick={(e) => e.stopPropagation()}
        onKeyDown={(e) => {
          if (e.key === 'Escape') onClose()
          const n = Number(e.key)
          if (n >= 1 && n <= bills.length) onAddTo(bills[n - 1])
        }}
      >
        <div>
          <p className="text-title font-extrabold">Table {table.label} is busy</p>
          <p className="text-caption text-text-secondary">
            Someone new sitting here? Open their own bill. Same people ordering more? Add to their
            bill.
          </p>
        </div>

        <button
          ref={newRef}
          type="button"
          onClick={onNew}
          className="flex w-full items-center gap-3 rounded-2xl border-2 border-emerald-400 bg-emerald-50 p-4 text-left text-emerald-900 outline-none transition hover:bg-emerald-100 focus-visible:ring-4 focus-visible:ring-emerald-300"
        >
          <span className="grid size-12 place-items-center rounded-xl bg-emerald-500 text-body-lg font-black text-white">
            <Plus className="size-6" aria-hidden />
          </span>
          <span className="flex-1">
            <span className="block text-body-lg font-extrabold">New bill · {next}</span>
            <span className="block text-caption">
              A separate bill for the new people at this table
            </span>
          </span>
          <span className="hidden text-[11px] font-bold opacity-70 sm:inline">Enter</span>
        </button>

        <div className="space-y-2">
          <p className="text-caption font-bold text-text-secondary">Running bills</p>
          {bills.map((b, i) => {
            const o = orders.find((x) => x.id === b.id)
            const label = b.bill ? `${table.label}-${b.bill}` : `#${b.token}`
            return (
              <div
                key={b.id}
                className="flex flex-wrap items-center gap-2 rounded-2xl border-2 border-rose-200 bg-rose-50 p-3"
              >
                <span className="min-w-[5rem] text-body-lg font-black text-rose-800">{label}</span>
                <span className="flex-1 text-caption text-rose-900">{money(b.amount)}</span>
                <Button
                  size="sm"
                  variant="outline"
                  onClick={() => onAddTo(b)}
                  leftIcon={<Plus className="size-4" />}
                >
                  Add items <Kbd muted>{i + 1}</Kbd>
                </Button>
                {o &&
                  (b.printed ? (
                    <Button size="sm" variant="success" onClick={() => onCollect(o)}>
                      ₹ Collect
                    </Button>
                  ) : (
                    <FinalBillButton order={o} />
                  ))}
                {o && (
                  <button
                    type="button"
                    onClick={() => onCancel(o)}
                    title="Cancel this bill"
                    aria-label={`Cancel ${label}`}
                    className="grid size-8 place-items-center rounded-lg border border-red-200 bg-red-50 text-red-600 hover:bg-red-100"
                  >
                    <XCircle className="size-4" />
                  </button>
                )}
              </div>
            )
          })}
        </div>

        <button
          type="button"
          onClick={onClose}
          className="w-full text-center text-caption font-semibold text-text-secondary hover:text-foreground"
        >
          Back to tables (Esc)
        </button>
      </div>
    </div>
  )
}

/* --------------------------------------------------------------- item entry */

type Suggestion =
  | { kind: 'product'; key: string; product: Product; section: string; price: number }
  | { kind: 'combo'; key: string; id: string; name: string; price: number; imageUrl: string | null }

function ItemEntry({
  products,
  combos,
  categoryOrder,
  itemRef,
  qtyRef,
  onAdd,
  onOptions,
  onDone,
  onBack,
}: {
  products: Product[]
  combos: {
    id: string
    name: string
    comboPrice: number
    imageUrl: string | null
    isVisible: boolean
    isActiveNow: boolean
  }[]
  categoryOrder: string[]
  itemRef: RefObject<HTMLInputElement | null>
  qtyRef: RefObject<HTMLInputElement | null>
  onAdd: (l: PickedLine) => void
  onOptions: (p: Product, qty: number, variant?: string) => void
  /** Enter on an empty dish box: on to the customer. */
  onDone: () => void
  /** Esc on an empty box. */
  onBack: () => void
}) {
  const [query, setQuery] = useState('')
  const [cursor, setCursor] = useState(0)
  const [pending, setPending] = useState<Suggestion | null>(null)
  const [qty, setQty] = useState('1')

  const sellable = useMemo(() => products.filter((p) => p.isVisible && p.inStock), [products])
  const liveCombos = useMemo(() => combos.filter((c) => c.isVisible && c.isActiveNow), [combos])
  const { qty: typedQty, text } = splitQty(query)
  const q = text.trim().toLowerCase()

  const found = useMemo<Suggestion[]>(() => {
    if (!q) return []
    const order = new Map(categoryOrder.map((c, i) => [c, i]))
    return [
      ...liveCombos.map((c) => ({
        s: score(c.name, 'combo', q),
        e: {
          kind: 'combo' as const,
          key: `c-${c.id}`,
          id: c.id,
          name: c.name,
          price: c.comboPrice,
          imageUrl: c.imageUrl,
        },
      })),
      ...sellable.map((p) => ({
        s: Math.max(
          score(p.name, p.categoryName ?? '', q),
          ...p.variants.map((v) => score(`${p.name} ${v.name}`, '', q) - 5),
        ),
        e: {
          kind: 'product' as const,
          key: `p-${p.id}`,
          product: p,
          section: p.categoryName ?? 'Other',
          price: p.effectivePrice ?? p.sellingPrice,
        },
      })),
    ]
      .filter((x) => x.s > 0)
      .sort(
        (a, b) =>
          b.s - a.s ||
          (a.e.kind === 'product' && b.e.kind === 'product'
            ? (order.get(a.e.section) ?? 99) - (order.get(b.e.section) ?? 99)
            : 0),
      )
      .slice(0, 8)
      .map((x) => x.e)
  }, [q, sellable, liveCombos, categoryOrder])

  useEffect(() => setCursor(0), [q])

  function commit(s: Suggestion, n: number) {
    const quantity = Math.max(1, Math.min(99, n))
    if (s.kind === 'combo') {
      onAdd({
        type: 'combo',
        id: s.id,
        name: s.name,
        unitPrice: s.price,
        imageUrl: s.imageUrl,
        quantity,
      })
    } else {
      const p = s.product
      const v = p.variants.length === 1 ? p.variants[0] : undefined
      if (p.addons.length > 0 || (p.variants.length > 1 && !v)) {
        onOptions(p, quantity, v?.id)
      } else {
        onAdd({
          type: 'product',
          id: p.id,
          name: v ? `${p.name} (${v.name})` : p.name,
          unitPrice: v ? sizePrice(v) : (p.effectivePrice ?? p.sellingPrice),
          imageUrl: p.imageUrl,
          variant: v?.id,
          quantity,
        })
      }
    }
    setQuery('')
    setPending(null)
    setQty('1')
  }

  /** Dish chosen: "2*paneer" adds straight away; otherwise on to the quantity. */
  function choose(s: Suggestion) {
    if (typedQty > 1) {
      commit(s, typedQty)
      itemRef.current?.focus()
      return
    }
    setPending(s)
    setQuery(s.kind === 'combo' ? s.name : s.product.name)
    setQty('1')
    setTimeout(() => qtyRef.current?.select(), 0)
  }

  function onItemKey(e: ReactKeyboardEvent<HTMLInputElement>) {
    if (e.ctrlKey || e.metaKey) return
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(c + 1, Math.max(0, found.length - 1)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(0, c - 1))
    } else if (e.key === 'Tab' && !e.shiftKey && !pending) {
      // Tab: straight to the customer's mobile (then name, then KOT).
      e.preventDefault()
      setQuery('')
      onDone()
    } else if (e.key === 'Enter') {
      e.preventDefault()
      if (!q) return onDone()
      if (found[cursor]) choose(found[cursor])
      else toast.error('No dish matches. Try the first letters, like “pb” for Paneer Butter.')
    } else if (e.key === 'Escape') {
      e.preventDefault()
      if (query) {
        setQuery('')
        setPending(null)
      } else onBack()
    }
  }

  return (
    <div className="flex min-w-0 flex-1 items-center gap-2">
        <div className="relative min-w-0 flex-1">
          <Input
            id="qo-item"
            ref={itemRef}
            value={query}
            autoComplete="off"
            placeholder="Type a dish, press Enter"
            aria-label="Item name"
            title="↑↓ to pick, Enter for quantity, Enter to add. 2*pan adds two. Tab goes on to the bill."
            className="h-11 px-4 text-body font-semibold"
            role="combobox"
            aria-expanded={found.length > 0 && !pending}
            aria-controls="qo-item-list"
            onChange={(e) => {
              setQuery(e.target.value)
              setPending(null)
            }}
            onKeyDown={onItemKey}
          />
          {found.length > 0 && !pending && (
            <ul
              id="qo-item-list"
              role="listbox"
              className="absolute inset-x-0 top-full z-30 mt-1 max-h-80 overflow-y-auto rounded-2xl border border-border bg-surface p-1 shadow-premium"
            >
              {found.map((s, i) => (
                <li key={s.key} role="option" aria-selected={i === cursor}>
                  <button
                    type="button"
                    onMouseEnter={() => setCursor(i)}
                    onMouseDown={(e) => e.preventDefault()}
                    onClick={() => choose(s)}
                    className={cn(
                      'flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-left',
                      i === cursor ? 'bg-primary/10' : 'hover:bg-surface-muted',
                    )}
                  >
                    <FoodDot type={s.kind === 'product' ? s.product.foodType : null} />
                    <span className="min-w-0 flex-1">
                      <span className="block truncate font-semibold text-foreground">
                        {s.kind === 'combo' ? s.name : s.product.name}
                      </span>
                      <span className="block truncate text-small text-text-muted">
                        {s.kind === 'combo' ? 'Combo' : s.section}
                        {s.kind === 'product' && s.product.variants.length > 1
                          ? ` · ${s.product.variants.length} sizes`
                          : ''}
                      </span>
                    </span>
                    <span className="font-bold text-foreground">{money(s.price)}</span>
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
        <div className="w-16 shrink-0">
          <Input
            id="qo-qty"
            aria-label="Quantity"
            ref={qtyRef}
            value={qty}
            inputMode="numeric"
            disabled={!pending}
            className="h-11 px-2 text-center text-body-lg font-bold"
            onChange={(e) => setQty(e.target.value.replace(/\D/g, '').slice(0, 2))}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && pending && !e.ctrlKey && !e.metaKey) {
                e.preventDefault()
                commit(pending, Number(qty) || 1)
                itemRef.current?.focus()
              } else if (e.key === 'Escape') {
                e.preventDefault()
                setPending(null)
                itemRef.current?.focus()
              }
            }}
          />
        </div>
        <Button
          className="h-11 shrink-0 px-4"
          disabled={!pending && !found[cursor]}
          onClick={() => {
            const s = pending ?? found[cursor]
            if (!s) return
            commit(s, pending ? Number(qty) || 1 : typedQty)
            itemRef.current?.focus()
          }}
          leftIcon={<Plus className="size-5" />}
        >
          Add
        </Button>
    </div>
  )
}

/** "+ Discount", "+ Kitchen note": an optional field that opens on a tap. */
function AddOn({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="inline-flex h-9 items-center gap-1 rounded-lg border border-dashed border-border px-2.5 text-small font-semibold text-text-secondary hover:border-primary hover:text-primary"
    >
      <Plus className="size-3.5" aria-hidden /> {label}
    </button>
  )
}

function FoodDot({ type }: { type: Product['foodType'] | null }) {
  if (!type) return <span className="size-3.5 shrink-0" />
  const veg = type === 'veg'
  return (
    <span
      className={cn(
        'grid size-3.5 shrink-0 place-items-center rounded-sm border-[1.5px]',
        veg ? 'border-emerald-600' : 'border-rose-600',
      )}
      aria-label={veg ? 'Veg' : 'Non-veg'}
    >
      <span className={cn('size-1.5 rounded-full', veg ? 'bg-emerald-600' : 'bg-rose-600')} />
    </span>
  )
}

/* ---------------------------------------------------------------- bill lines */

const CANCEL_REASONS = [
  'Customer said no',
  'Ordered by mistake',
  'Taking too long',
  'Not available',
]

/**
 * A running table bill: what each KOT took to the kitchen, with a cancel per
 * line (reason optional). Cancelled food stays, struck out, out of the total.
 * Taking off the last item cancels the order: said before it happens.
 */
function RunningBill({
  order,
  unsent,
  onCancelled,
}: {
  order: Order
  /** New items picked for this bill and not sent yet. */
  unsent: number
  /** Its last item was cancelled, and the order with it. */
  onCancelled: () => void
}) {
  const qc = useQueryClient()
  const setStatus = useOrderStatus()
  const kotFor = useKotFor()
  const [cancelling, setCancelling] = useState<{ id: number; name: string; max: number } | null>(
    null,
  )
  const [qty, setQty] = useState(1)
  const [reason, setReason] = useState('')
  const [busy, setBusy] = useState(false)
  const kots = [...new Set(order.items.map((i) => i.kotNo ?? 1))].sort((a, b) => a - b)
  const cancelled = order.cancelledItems ?? []
  const wholeOrder =
    !!cancelling && qty >= cancelling.max && order.items.every((i) => i.id === cancelling.id || i.quantity === 0)

  async function confirmCancel() {
    if (!cancelling) return
    setBusy(true)
    try {
      if (wholeOrder) {
        await setStatus.mutateAsync({ id: order.id, status: 'cancelled', reason: reason.trim() || undefined })
        toast.success(`${order.tableLabel ? `Table ${order.tableLabel}` : `#${order.token}`} cancelled`)
        setCancelling(null)
        onCancelled()
        return
      }
      await apiClient.patch<Order>(`business/orders/${order.id}`, {
        quantities: { [cancelling.id]: cancelling.max - qty },
        cancelReason: reason.trim() || undefined,
        // Never prints by itself: the orange label on the bill asks, once for all.
        askCancelKot: kotFor(order),
      })
      toast.success(`${qty} × ${cancelling.name} cancelled`)
      setCancelling(null)
      void qc.invalidateQueries({ queryKey: ['owner'] })
      void qc.invalidateQueries({ queryKey: ['pos-tables-live'] })
    } catch (err) {
      fail(err)
    } finally {
      setBusy(false)
    }
  }

  return (
    <>
    <CancelKotAsk order={order} className="sticky top-0 z-10" />
    <div className="overflow-hidden rounded-2xl border border-border bg-surface">
      <p className="flex items-center justify-between bg-surface-muted px-3 py-2 text-small font-bold uppercase tracking-wide text-text-secondary">
        <span>Already on {order.tableLabel ?? `#${order.token}`}</span>
        <span className="normal-case tracking-normal">{money(order.total)}</span>
      </p>
      {kots.map((k) => {
        const lines = order.items.filter((i) => (i.kotNo ?? 1) === k)
        const gone = cancelled.filter((c) => c.kotNo === k)
        const at = lines[0]?.addedAt
        return (
          <div key={k} className="border-t border-border px-3 py-1.5">
            <p className="flex items-center justify-between text-[11px] font-bold text-text-muted">
              <span>KOT {k}</span>
              {at && (
                <span>
                  {new Date(at).toLocaleTimeString('en-IN', {
                    hour: 'numeric',
                    minute: '2-digit',
                    timeZone: 'Asia/Kolkata',
                  })}
                </span>
              )}
            </p>
            {lines.map((i) => (
              <div key={i.id} className="flex items-center gap-2 py-1 text-body">
                <span className="min-w-0 flex-1 break-words font-semibold">
                  {i.quantity} × {i.name}
                  {i.addons?.length ? (
                    <span className="font-normal text-text-muted"> · {i.addons.join(', ')}</span>
                  ) : null}
                </span>
                <span className="tabular-nums">{money(i.lineTotal)}</span>
                {i.id != null && (
                  <button
                    type="button"
                    title="Cancel this item"
                    aria-label={`Cancel ${i.name}`}
                    onClick={() => {
                      setCancelling({ id: i.id!, name: i.name, max: i.quantity })
                      setQty(1)
                      setReason('')
                    }}
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
                  >
                    <Trash2 className="size-3.5" />
                  </button>
                )}
              </div>
            ))}
            {gone.map((c, n) => (
              <div
                key={`x${n}`}
                className="flex items-center gap-2 py-0.5 text-caption text-red-600"
                title={c.reason ?? undefined}
              >
                <span className="min-w-0 flex-1 break-words line-through">
                  {c.quantity} × {c.name}
                </span>
                <span className="shrink-0 text-[11px] font-semibold no-underline">
                  cancelled{c.reason ? ` · ${c.reason}` : ''}
                </span>
              </div>
            ))}
          </div>
        )
      })}

      <Dialog open={!!cancelling} onOpenChange={(o) => !o && setCancelling(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>
              {wholeOrder ? `Cancel the whole order #${order.token}?` : `Cancel ${cancelling?.name}?`}
            </DialogTitle>
            <DialogDescription>
              {wholeOrder
                ? `${cancelling?.name} is the last item on this bill.`
                : 'It stays on the bill struck out, not in the total.'}
              {!wholeOrder && kotFor(order) && ' Print KOT is asked on the bill, once for everything you cancel.'}
            </DialogDescription>
          </DialogHeader>
          {wholeOrder && (
            <p role="alert" className="rounded-xl bg-destructive-soft px-3 py-2.5 text-caption font-semibold text-destructive">
              Taking it off cancels the order{order.tableLabel ? ` and frees table ${order.tableLabel}` : ''}. This can&apos;t be
              undone.
              {unsent > 0 && ` ${unsent} new ${unsent === 1 ? 'item' : 'items'} not sent yet will go too.`}
              {!!order.paidOnline && (order.onlineAmount ?? 0) > 0 && ` ${money(order.onlineAmount ?? 0)} paid online goes back to the customer.`}
            </p>
          )}
          {cancelling && cancelling.max > 1 && (
            <div className="flex items-center gap-3">
              <span className="text-caption font-bold">How many</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Fewer"
              >
                <Minus className="size-4" />
              </Button>
              <span className="w-8 text-center text-body font-extrabold tabular-nums">{qty}</span>
              <Button
                size="sm"
                variant="outline"
                onClick={() => setQty((q) => Math.min(cancelling.max, q + 1))}
                aria-label="More"
              >
                <Plus className="size-4" />
              </Button>
              <span className="text-small text-text-muted">of {cancelling.max}</span>
            </div>
          )}
          <div className="space-y-1.5">
            <p className="text-caption font-bold">
              Reason <span className="font-normal text-text-muted">(optional)</span>
            </p>
            <div className="flex flex-wrap gap-1.5">
              {CANCEL_REASONS.map((r) => (
                <button
                  key={r}
                  type="button"
                  onClick={() => setReason(reason === r ? '' : r)}
                  className={cn(
                    'rounded-full border px-2.5 py-1 text-small font-semibold',
                    reason === r
                      ? 'border-red-500 bg-red-50 text-red-700'
                      : 'border-border text-text-secondary',
                  )}
                >
                  {r}
                </button>
              ))}
            </div>
            <Input
              value={reason}
              maxLength={120}
              placeholder="Or type a reason"
              onChange={(e) => setReason(e.target.value)}
            />
          </div>
          <div className="grid grid-cols-2 gap-2">
            <Button variant="outline" onClick={() => setCancelling(null)}>
              {wholeOrder ? 'Keep order' : 'Keep it'}
            </Button>
            <Button
              className="bg-red-600 text-white hover:bg-red-700"
              isLoading={busy}
              onClick={() => void confirmCancel()}
            >
              {wholeOrder ? 'Yes, cancel order' : `Cancel ${qty > 1 ? `${qty} items` : 'item'}`}
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
    </>
  )
}

function BillLines({
  cart,
  onChange,
  onSetQty,
  newKot,
  flashKey,
}: {
  cart: Line[]
  /** The line just added: it glows for a moment. */
  flashKey?: string
  onChange: (key: string, by: number) => void
  onSetQty: (key: string, q: number) => void
  /** Adding to a running bill: these go as this KOT number. */
  newKot?: number | null
}) {
  if (cart.length === 0 && newKot) {
    return (
      <p className="rounded-2xl border-2 border-dashed border-border px-3 py-3 text-center text-small text-text-muted">
        New items go as <span className="font-bold text-foreground">KOT {newKot}</span> — tap a dish
        box or type its name
      </p>
    )
  }
  if (cart.length === 0) {
    return (
      <div className="grid place-items-center rounded-2xl border-2 border-dashed border-border py-6 text-center">
        <ReceiptText className="mb-2 size-8 text-text-muted" aria-hidden />
        <p className="text-caption font-semibold text-text-secondary">No items yet</p>
        <p className="text-small text-text-muted">
          Tap a dish, or type its name and press Enter
        </p>
      </div>
    )
  }
  return (
    <div
      className={cn(
        'overflow-hidden rounded-2xl border bg-surface',
        newKot ? 'border-2 border-primary' : 'border-border',
      )}
    >
      {newKot && (
        <p className="bg-primary px-3 py-1.5 text-small font-extrabold text-primary-foreground">
          New · KOT {newKot}
        </p>
      )}
      {/* Each dish: name and amount, then − qty + and 🗑 underneath — fits a narrow panel. */}
      <ul className="divide-y divide-border">
        {cart.map((l, i) => (
          <li
            key={l.key}
            data-key={l.key}
            className={cn(
              'px-2.5 py-2 transition-colors duration-700',
              flashKey === l.key && 'bg-primary/15',
            )}
          >
            <div className="flex items-start gap-2">
              <span className="w-5 shrink-0 pt-0.5 text-small font-semibold text-text-muted">
                {i + 1}
              </span>
              <span className="min-w-0 flex-1 break-words text-body font-semibold leading-snug text-foreground">
                {l.name}
              </span>
              <span className="shrink-0 text-body font-bold tabular-nums">
                {money(l.unitPrice * l.quantity)}
              </span>
            </div>
            <div className="mt-1 flex items-center gap-2 pl-7">
              <span className="flex-1 text-small text-text-muted">{money(l.unitPrice)} each</span>
              <span className="flex items-center rounded-lg border border-border">
                <button
                  type="button"
                  aria-label="One less"
                  onClick={() => onChange(l.key, -1)}
                  className="grid size-8 place-items-center text-primary"
                >
                  <Minus className="size-3.5" />
                </button>
                <input
                  value={l.quantity}
                  inputMode="numeric"
                  aria-label={`Quantity of ${l.name}`}
                  onChange={(e) => onSetQty(l.key, Number(e.target.value.replace(/\D/g, '')) || 1)}
                  className="w-8 bg-transparent text-center text-body font-bold outline-none"
                />
                <button
                  type="button"
                  aria-label="One more"
                  onClick={() => onChange(l.key, 1)}
                  className="grid size-8 place-items-center text-primary"
                >
                  <Plus className="size-3.5" />
                </button>
              </span>
              <button
                type="button"
                aria-label={`Remove ${l.name}`}
                title="Remove"
                onClick={() => onChange(l.key, -l.quantity)}
                className="grid size-8 shrink-0 place-items-center rounded-lg bg-red-50 text-red-600 hover:bg-red-100"
              >
                <Trash2 className="size-4" />
              </button>
            </div>
          </li>
        ))}
      </ul>
    </div>
  )
}

/* -------------------------------------------------------------------- bits */

function Row({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <div
      className={cn(
        'flex items-center justify-between',
        green ? 'text-success' : 'text-text-secondary',
      )}
    >
      <span>{label}</span>
      <span className="font-semibold">{value}</span>
    </div>
  )
}

function Kbd({ children, muted }: { children: ReactNode; muted?: boolean }) {
  return (
    <kbd
      className={cn(
        'ml-1.5 hidden rounded px-1.5 py-px font-sans text-[0.65rem] font-bold lg:inline',
        muted ? 'bg-surface-muted text-text-muted' : 'bg-white/25',
      )}
    >
      {children}
    </kbd>
  )
}

