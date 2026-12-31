import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence } from 'framer-motion'
import { Minus, Plus, Trash2, Coins, Utensils, Info, Clock, PlusCircle } from 'lucide-react'
import type { ServiceType } from './serviceTypes'
import {
  CounterShopNote,
  FulfilmentPicker,
  PaymentPicker,
  PickupWhenPicker,
  ReadyInNote,
  ShopModePicker,
  YourTableCard,
} from './CheckoutChoices'
import { DeliveryDetails } from './delivery/DeliveryDetails'
import {
  isValidPhone,
  normalisePhone,
  readSavedDelivery,
  saveDelivery,
  type DeliveryDraft,
} from './delivery/deliveryDraft'
import { cn } from '@/utils/cn'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { useBusinessLoyalty } from '@/features/wallet/hooks/useCoins'
import { useCoinValue } from '@/features/wallet/coinMoney'
import { cart, cartCoupon, cartSubtotal, lineKey, optionsLabel, useCart, useCartCoupon } from './cartStore'
import { orderLines } from './orderLines'
import { useOrderCheckout, isOrderPaymentCancelled } from './useOrderCheckout'
import { waitForPageInteractive } from '@/features/payments/razorpay'
import { defaultChoice, paymentChoices, splitPayment, type PaymentChoice } from './paymentSplit'
import { since } from '@/features/owner/orderStage'
import { formatRupees } from '@/features/wallet/coinMoney'
import { SignInDialog } from '@/features/auth/components/SignInDialog'
import { ROUTES } from '@/constants/routes'
import { useCartQuote } from '@/features/rewards/useRewards'
import { BillDiscountProgress, CouponPicker, NextRewardHint } from '@/features/rewards/CartRewards'
import { customerOrderService } from './customerOrderService'
import { CartSuggestions } from './CartSuggestions'

/** ₹ value of one coin — mirrors backend config('loyalty.coin_value') default. */
const COIN_VALUE = 1

/** Today's date in India, "2026-12-15". */
function istToday(): string {
  return new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' })
}

/** "18:30" picked today (or tomorrow, if that time has passed) as an ISO time in IST. */
function pickupIso(hhmm: string): string | undefined {
  if (!/^\d{2}:\d{2}$/.test(hhmm)) return undefined
  let at = new Date(`${istToday()}T${hhmm}:00+05:30`)
  if (at.getTime() < Date.now()) at = new Date(at.getTime() + 24 * 3600_000)
  return at.toISOString()
}

function placeLabel(signedIn: boolean, chargedNow: number, stage: string, total: number, byUpi: boolean): string {
  if (stage === 'paying') return 'Complete the payment…'
  if (stage === 'verifying') return 'Confirming payment…'
  if (!signedIn) return 'Sign in to order'
  if (byUpi && total > 0) return `Place order and pay ₹${total}`
  return chargedNow > 0 ? `Pay ₹${chargedNow}` : `Place order · ₹${total}`
}

interface CartSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/** Cart + checkout (Phase 7.5). Review items, optionally spend coins, confirm. */
export function CartSheet({ open, onOpenChange }: CartSheetProps) {
  const current = useCart()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const [useCoins, setUseCoins] = useState(false)
  const [note, setNote] = useState('')
  // The coupon the customer chose, here or on the shop page; the server's quote says whether it holds.
  const couponCode = useCartCoupon(current?.businessSlug ?? '')
  const setCouponCode = (code: string | null) =>
    cartCoupon.set(code && current ? { slug: current.businessSlug, code } : null)
  // Signing in (or signing up) happens over the cart and never places the order
  // by itself: once in, coins, coupons and payment options appear and the
  // customer reviews them and taps Place order.
  const [askSignIn, setAskSignIn] = useState(false)

  // Service (fulfilment) context (Phase 7.6). Config is captured on the cart; a
  // pickup-only shop falls back cleanly so bakeries see no change.
  const service = current?.service
  const modes: ServiceType[] = service?.modes ?? ['pickup']
  const tables = service?.tables ?? []
  const deliveryFee = service?.deliveryFee ?? 0
  const preboundTableId = current?.tableId ?? null

  const [serviceType, setServiceType] = useState<ServiceType>('pickup')
  const [tableId, setTableId] = useState<string | null>(null)
  const [changingTable, setChangingTable] = useState(false)
  const pickedTable = tableId ? tables.find((t) => t.id === tableId) ?? null : null
  const [delivery, setDelivery] = useState<DeliveryDraft>(() => readSavedDelivery())
  // Pickup: as soon as possible, or a time later today the customer picks.
  const [pickupWhen, setPickupWhen] = useState<'asap' | 'later'>('asap')
  const [pickupTime, setPickupTime] = useState('')
  const prepMinutes = service?.prepMinutes ?? null
  const isCounterShop = service?.layout === 'counter'
  // "Order more" on an order already placed: these items join it.
  const chosenAddTo = current?.addTo ?? null
  const [adding, setAdding] = useState(false)
  // Ordering again soon joins the open bill by itself, unless the customer wants another one.
  const [separate, setSeparate] = useState(false)

  // "Order at shop" covers every counter / table mode; "Home delivery" is its own.
  const shopModes: ServiceType[] = modes.filter((m) => m !== 'delivery')
  const offersDelivery = modes.includes('delivery')
  const [lastShopMode, setLastShopMode] = useState<ServiceType>('pickup')

  // How the shop takes payment -- already reconciled with the gateway on the
  // server, so whatever is offered here is something it will accept.
  const payment = service?.payment
  const [paymentChoice, setPaymentChoice] = useState<PaymentChoice>(() => defaultChoice(payment))

  // The customer's coin balance at this shop (only when signed in).
  const { data: loyalty } = useBusinessLoyalty(current?.businessSlug ?? '', open && isAuthenticated && Boolean(current))
  const balance = loyalty?.businessBalance ?? 0
  const coinValue = useCoinValue()

  /**
   * The sheet steps aside while Razorpay is open (see beforePaymentOpens) and
   * comes back if the payment does not go through. Coming back is not a fresh
   * cart: the address, note, coins and choices the customer set must survive,
   * so the reset below is skipped once.
   */
  const handedOff = useRef(false)
  const resuming = useRef(false)

  useEffect(() => {
    if (open) {
      if (resuming.current) {
        resuming.current = false
        return
      }
      setUseCoins(false)
      setSeparate(false)
      setNote('')
      // Scanned a table QR ⇒ default to dine-in; else the shop's preferred mode.
      const initial: ServiceType = preboundTableId ? 'dine_in' : service?.defaultMode ?? 'pickup'
      const start = modes.includes(initial) ? initial : modes[0]
      setServiceType(start)
      setLastShopMode(start !== 'delivery' ? start : shopModes[0] ?? 'pickup')
      setTableId(preboundTableId)
      setChangingTable(false)
      // Last address used on this device; the account's number if none saved.
      setDelivery(readSavedDelivery(user?.phone))
      setPaymentChoice(defaultChoice(payment))
      setPickupWhen('asap')
      setPickupTime('')
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open])

  const isDelivery = serviceType === 'delivery'
  // Sub-choices under "Order at shop" (pickup / dine-in / takeaway) when there are several.
  const showShopModes = !isDelivery && shopModes.length > 1
  const deliveryPhone = normalisePhone(delivery.phone)
  const addressReady = !isDelivery || (delivery.address.trim().length > 0 && isValidPhone(deliveryPhone))
  const fee = isDelivery ? deliveryFee : 0
  const isPickupLike = serviceType === 'pickup' || serviceType === 'takeaway'
  const offersLater = isPickupLike && service?.pickupLater !== false
  const laterIso = offersLater && pickupWhen === 'later' ? pickupIso(pickupTime) : undefined
  const laterMissing = offersLater && pickupWhen === 'later' && !laterIso

  function chooseFulfilment(next: 'shop' | 'delivery') {
    if (next === 'delivery') {
      if (serviceType !== 'delivery') setLastShopMode(serviceType)
      setServiceType('delivery')
    } else {
      setServiceType(shopModes.includes(lastShopMode) ? lastShopMode : shopModes[0] ?? 'pickup')
    }
  }

  // Table-QR and online orders are switched on and off apart by the shop.
  const tableChoice =
    serviceType === 'dine_in' && tableId ? { table: tableId, tableScanned: Boolean(preboundTableId) } : {}

  // The server prices the cart — bill discount and coupon included — exactly as
  // the order will be; the local sums only fill in until the first quote lands.
  const { data: quote } = useCartQuote(
    open && current
      ? {
          business: current.businessSlug,
          items: orderLines(current),
          serviceType,
          ...tableChoice,
          couponCode: couponCode ?? undefined,
          // The server caps these as the order will; GST is worked out after them.
          coinsToUse: useCoins && balance > 0 ? balance : undefined,
        }
      : null,
  )
  const joins = quote?.joins ?? null
  const addTo = chosenAddTo ?? (joins && !separate ? { id: joins.id, token: joins.token } : null)
  // The open bill's own numbers, when the server worked them out for this one.
  const joining = addTo && joins?.id === addTo.id ? joins : null
  const subtotal = quote?.subtotal ?? cartSubtotal(current)
  const savings = quote?.savings ?? 0
  const discounted = Math.max(0, subtotal - savings)
  // Coins are a combo perk: the cap is the sum of each combo's "accept up to N
  // coins" (× quantity). No coin-accepting combo ⇒ coins can't be applied.
  const comboCoinCap =
    quote?.comboCoinCap ??
    (current?.items ?? []).reduce((sum, i) => sum + (i.type === 'combo' ? (i.coinsAccepted ?? 0) * i.quantity : 0), 0)
  const coinsAccepted = comboCoinCap > 0
  const coinsToApply = useCoins
    ? Math.min(balance, comboCoinCap, Math.floor(discounted / COIN_VALUE))
    : 0
  const coinDiscount = coinsToApply * COIN_VALUE
  // A GST shop's bill is the server's: tax, service charge and round-off on top.
  const tax = quote?.tax ?? null
  const payable = tax
    ? quote!.total
    : Math.round((Math.max(0, discounted - coinDiscount) + fee) * 100) / 100
  const totalSaved = Math.round((savings + coinDiscount) * 100) / 100
  const couponHolds = Boolean(couponCode && quote?.coupon && !quote.couponError)
  // The shop paused orders (or closed) — the menu stays browsable, checkout does not.
  const notTaking = quote?.acceptingOrders === false
  const split = splitPayment(payable, paymentChoice, payment)
  const choices = paymentChoices(payment)
  const showPaymentPicker = choices.length > 1
  const byUpi = paymentChoice === 'upi'

  // Guard the toggle: alert instead of silently doing nothing when there's
  // nothing to apply.
  function toggleCoins(next: boolean) {
    if (next && balance <= 0) {
      toast.info('You don’t have any coins at this shop yet.')
      return
    }
    setUseCoins(next)
  }

  const checkout = useOrderCheckout({
    // The sheet is a Radix modal, which blocks clicks on everything outside it
    // -- including Razorpay, which mounts into <body>. Left open, it leaves the
    // customer looking at a payment window they cannot touch. So it steps
    // aside first, and Checkout opens only once the page is clickable again.
    beforePaymentOpens: async () => {
      handedOff.current = true
      onOpenChange(false)
      await waitForPageInteractive()
    },
  })

  /** Put the cart back as the customer left it, after a payment that did not go through. */
  function resumeCart() {
    if (!handedOff.current) return
    handedOff.current = false
    resuming.current = true
    onOpenChange(true)
  }

  async function submitOrder() {
    try {
      const order = await checkout.placeOrder({
        business: current!.businessSlug,
        items: orderLines(current!),
        couponCode: couponHolds ? couponCode! : undefined,
        coinsToUse: coinsToApply,
        note: note.trim() || undefined,
        serviceType,
        ...tableChoice,
        serviceAddress: isDelivery ? delivery.address.trim() || undefined : undefined,
        deliveryPhone: isDelivery ? deliveryPhone : undefined,
        deliveryLat: isDelivery ? delivery.point?.lat : undefined,
        deliveryLng: isDelivery ? delivery.point?.lng : undefined,
        paymentChoice,
        pickupAt: laterIso,
      })
      if (isDelivery) saveDelivery({ ...delivery, phone: deliveryPhone })

      // Placed (and paid, if it was online) → empty the cart, close the sheet,
      // and go to the orders page where the token shows.
      handedOff.current = false
      cart.clear()
      cartCoupon.set(null)
      void queryClient.invalidateQueries({ queryKey: ['customer', 'orders'] })
      if (byUpi && order.upiState) {
        // Straight to the bill, with their UPI app one tap away.
        navigate(ROUTES.billPay(order.id), { replace: true, state: { payNow: true } })
        return
      }
      toast.success(
        order.paidOnline ? `Paid! Your token is ${order.token}.` : `Order placed! Your token is ${order.token}.`,
      )
      // Replacing the cart's history entry closes the sheet; Back then returns to the shop.
      navigate(ROUTES.orders, { replace: true })
    } catch (err) {
      // Closing the payment window is a decision, not an error: the order was
      // withdrawn and the cart is still here to try again.
      if (isOrderPaymentCancelled(err)) {
        resumeCart()
        toast.info('Payment cancelled. Your cart is still here.')
        return
      }
      resumeCart()
      toast.error(
        err instanceof ApiError ? err.message : err instanceof Error ? err.message : MESSAGES.errors.generic,
      )
    }
  }

  /** The cart joins the order already placed: one bill, and the kitchen gets only the new items. */
  async function addToOrder() {
    if (!current || !addTo) return
    if (!isAuthenticated) {
      setAskSignIn(true)
      return
    }
    setAdding(true)
    try {
      const order = await customerOrderService.addItems(addTo.id, orderLines(current))
      cart.clear()
      void queryClient.invalidateQueries({ queryKey: ['customer', 'orders'] })
      toast.success(`Added to order ${order.token}. The shop has it.`)
      navigate(ROUTES.orders, { replace: true })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : err instanceof Error ? err.message : MESSAGES.errors.generic)
    } finally {
      setAdding(false)
    }
  }

  async function handlePlace() {
    if (addTo) {
      await addToOrder()
      return
    }
    if (laterMissing) {
      toast.info('Pick a pickup time, or choose “As soon as possible”.')
      return
    }
    if (isDelivery && !delivery.address.trim()) {
      toast.info('Please add a delivery address.')
      return
    }
    if (isDelivery && !isValidPhone(deliveryPhone)) {
      toast.info('Please add a 10-digit mobile number for the delivery.')
      return
    }
    if (!isAuthenticated) {
      setAskSignIn(true)
      return
    }
    await submitOrder()
  }

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="right" className="flex w-full max-w-md flex-col gap-0 p-0">
        <>
            <SheetHeader className="border-b border-border px-5 py-4">
              <SheetTitle>{addTo ? `Add to order ${addTo.token}` : 'Your order'}</SheetTitle>
              <SheetDescription>{current?.businessName}</SheetDescription>
            </SheetHeader>

            <div className="flex-1 space-y-4 overflow-y-auto px-5 py-5">
              {notTaking && (
                <div className="flex items-start gap-2 rounded-xl border border-warning/40 bg-warning-soft px-3 py-2.5 text-caption text-foreground">
                  <Clock className="mt-0.5 size-4 shrink-0 text-warning" aria-hidden />
                  <span>
                    <b>We are not taking orders right now.</b> You can still look through the menu — please check back
                    in a little while.
                  </span>
                </div>
              )}
              {!current || current.items.length === 0 ? (
                <p className="py-8 text-center text-body text-text-muted">Your cart is empty.</p>
              ) : (
                <>
                  <ul className="space-y-3">
                    {current.items.map((item) => (
                      <li key={lineKey(item)} className="flex items-center gap-3">
                        <span className="grid size-11 shrink-0 place-items-center overflow-hidden rounded-image bg-surface-muted">
                          {item.imageUrl ? (
                            <img src={item.imageUrl} alt="" className="size-full object-cover" />
                          ) : (
                            <Utensils className="size-4 text-text-muted" aria-hidden />
                          )}
                        </span>
                        <div className="min-w-0 flex-1">
                          <p className="truncate text-body font-medium text-foreground">{item.name}</p>
                          {item.options && (
                            <p className="truncate text-small text-text-muted">{optionsLabel(item.options)}</p>
                          )}
                          <p className="text-caption text-text-secondary">₹{item.unitPrice}</p>
                        </div>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            aria-label="Decrease"
                            onClick={() => cart.setLineQuantity(lineKey(item), item.quantity - 1)}
                            className="grid size-7 place-items-center rounded-full border border-border text-foreground hover:bg-surface-muted"
                          >
                            <Minus className="size-3.5" aria-hidden />
                          </button>
                          <span className="w-5 text-center text-body font-medium">{item.quantity}</span>
                          <button
                            type="button"
                            aria-label="Increase"
                            onClick={() => cart.setLineQuantity(lineKey(item), item.quantity + 1)}
                            className="grid size-7 place-items-center rounded-full border border-border text-foreground hover:bg-surface-muted"
                          >
                            <Plus className="size-3.5" aria-hidden />
                          </button>
                          <button
                            type="button"
                            aria-label={`Remove ${item.name}`}
                            onClick={() => cart.removeLine(lineKey(item))}
                            className="ml-1 text-text-muted hover:text-destructive"
                          >
                            <Trash2 className="size-4" aria-hidden />
                          </button>
                        </div>
                      </li>
                    ))}
                  </ul>

                  <CartSuggestions current={current} lines={orderLines(current)} addingTo={Boolean(addTo)} />

                  {addTo && (
                    <div className="space-y-2 rounded-2xl border-2 border-violet-400 bg-violet-50 p-3 text-caption dark:bg-violet-950/40">
                      <p className="flex items-center gap-1.5 font-bold text-foreground">
                        <PlusCircle className="size-4 text-violet-600" aria-hidden /> These items join order {addTo.token}
                      </p>
                      <p className="text-text-secondary">
                        {joining?.placedAt
                          ? `Ordered ${since(joining.placedAt)} ago, not paid yet: ${formatRupees(joining.total)}. One bill for both.`
                          : 'The shop gets a kitchen ticket for them straight away. One bill for both.'}
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          setSeparate(true)
                          cart.stopAddTo()
                        }}
                        className="min-h-9 text-caption font-semibold text-primary underline"
                      >
                        Make it a separate order
                      </button>
                    </div>
                  )}

                  {!addTo && isCounterShop && <CounterShopNote />}

                  {/* Order at shop vs home delivery — only when the shop delivers. */}
                  {!addTo && offersDelivery && (
                    <FulfilmentPicker delivery={isDelivery} deliveryFee={deliveryFee} onChoose={chooseFulfilment} />
                  )}

                  {/* At the shop: pickup / dine-in / takeaway, when the shop offers more than one. */}
                  {!addTo && showShopModes && (
                    <ShopModePicker modes={shopModes} value={serviceType} onChange={setServiceType} titled={!offersDelivery} />
                  )}

                  {/* Dine-in table (Phase 7.6). Pre-bound from a table QR, else pickable. */}
                  {!addTo && serviceType === 'dine_in' && (
                    pickedTable && !changingTable ? (
                      <YourTableCard table={pickedTable} onChange={tables.length > 1 ? () => setChangingTable(true) : undefined} />
                    ) : tables.length > 0 ? (
                      <label className="block space-y-1">
                        <span className="text-caption font-medium text-foreground">Table</span>
                        <select
                          value={tableId ?? ''}
                          onChange={(e) => {
                            setTableId(e.target.value || null)
                            setChangingTable(false)
                          }}
                          className="w-full rounded-xl border border-border bg-surface px-3 py-2 text-body text-foreground focus:border-primary focus:outline-none"
                        >
                          <option value="">No specific table (tell the waiter)</option>
                          {tables.map((t) => (
                            <option key={t.id} value={t.id}>
                              {t.label}
                            </option>
                          ))}
                        </select>
                      </label>
                    ) : null
                  )}

                  {/* Home delivery: address (typed, current location or map) + mobile. */}
                  <AnimatePresence initial={false}>
                    {!addTo && isDelivery && <DeliveryDetails key="delivery" value={delivery} onChange={setDelivery} />}
                  </AnimatePresence>

                  {/* Pickup: as soon as possible, or a time later today. */}
                  {!addTo && offersLater && (
                    <div className="space-y-2">
                      <PickupWhenPicker value={pickupWhen} onChange={setPickupWhen} prepMinutes={prepMinutes} />
                      {pickupWhen === 'later' && (
                        <label className="flex items-center gap-3">
                          <span className="text-caption font-medium text-foreground">Pickup at</span>
                          <input
                            type="time"
                            value={pickupTime}
                            onChange={(e) => setPickupTime(e.target.value)}
                            className="h-11 rounded-xl border border-border bg-surface px-3 text-body text-foreground focus:border-primary focus:outline-none"
                          />
                        </label>
                      )}
                    </div>
                  )}

                  {!addTo && prepMinutes && !isDelivery && <ReadyInNote minutes={prepMinutes} />}

                  {!addTo && isAuthenticated && coinsAccepted && (
                    <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
                      <span className="min-w-0">
                        <span className="flex items-center gap-2 text-caption font-medium text-foreground">
                          <Coins className="size-4 text-premium" aria-hidden /> Pay with my Listee coins
                        </span>
                        <span className="text-small text-text-secondary">
                          {balance > 0
                            ? `You have ₹${(balance * coinValue).toLocaleString('en-IN')} (${balance} coins) · this offer takes up to ₹${(comboCoinCap * coinValue).toLocaleString('en-IN')}.`
                            : `No coins yet — this offer takes up to ₹${(comboCoinCap * coinValue).toLocaleString('en-IN')} in coins.`}
                        </span>
                      </span>
                      <Switch checked={useCoins} onCheckedChange={toggleCoins} />
                    </label>
                  )}

                  {!addTo && <Textarea
                    value={note}
                    onChange={(e) => setNote(e.target.value)}
                    rows={2}
                    placeholder="Add a note (optional)"
                  />}

                  {/* Rewards: the bill-discount nudge, the coupon, what this order earns. */}
                  {!addTo && quote && <BillDiscountProgress quote={quote} />}
                  {!addTo && quote && (
                    <CouponPicker quote={quote} applied={couponCode} onApply={setCouponCode} signedIn={isAuthenticated} />
                  )}

                  {!addTo && showPaymentPicker && (
                    <PaymentPicker choices={choices} value={paymentChoice} onChange={setPaymentChoice} serviceType={serviceType} />
                  )}

                  {addTo && (
                    <div className="space-y-1.5 rounded-2xl border border-border bg-surface p-3.5">
                      {joining && (
                        <>
                          <BillRow label="Already on the bill" value={formatRupees(joining.total)} />
                          <BillRow label="New items" value={formatRupees(joining.adds)} />
                        </>
                      )}
                      <div
                        className={cn(
                          'flex items-center justify-between text-body-lg font-extrabold text-foreground',
                          joining && 'border-t border-dashed border-border pt-2',
                        )}
                      >
                        <span>{joining ? 'Bill will be' : 'Adds about'}</span>
                        <span className="tabular-nums">{formatRupees(joining ? joining.totalAfter : subtotal)}</span>
                      </div>
                    </div>
                  )}

                  {/* The bill. Savings in green, then one clear "To pay". */}
                  {!addTo && <div className="space-y-1.5 rounded-2xl border border-border bg-surface p-3.5">
                    <p className="text-caption font-bold text-foreground">Bill details</p>
                    <BillRow label="Item total" value={`₹${subtotal}`} />
                    {(quote?.billDiscount ?? 0) > 0 && <BillRow label="Bill discount" value={`−₹${quote!.billDiscount}`} saving />}
                    {couponHolds && <BillRow label={`Coupon (${quote!.coupon!.code})`} value={`−₹${quote!.couponDiscount}`} saving />}
                    {coinsToApply > 0 && <BillRow label={`Coins (${coinsToApply})`} value={`−₹${coinDiscount}`} saving />}
                    {isDelivery && <BillRow label="Delivery fee" value={fee > 0 ? `₹${fee}` : 'FREE'} saving={fee === 0} />}
                    {tax && tax.serviceCharge > 0 && (
                      <BillRow label={`Service charge (${tax.serviceChargePercent}%)`} value={`₹${tax.serviceCharge}`} />
                    )}
                    {tax && tax.cgst + tax.sgst > 0 && (
                      <>
                        <BillRow label={tax.mode === 'inclusive' ? 'CGST (included)' : 'CGST'} value={`₹${tax.cgst}`} />
                        <BillRow label={tax.mode === 'inclusive' ? 'SGST (included)' : 'SGST'} value={`₹${tax.sgst}`} />
                      </>
                    )}
                    {tax && tax.roundOff !== 0 && (
                      <BillRow label="Round off" value={`${tax.roundOff < 0 ? '−' : ''}₹${Math.abs(tax.roundOff)}`} />
                    )}
                    {split.fee > 0 && (
                      <BillRow
                        label={
                          <span className="inline-flex items-center gap-1">
                            Payment fee <Info className="size-3" aria-label="Charged by the payment provider on online payments" />
                          </span>
                        }
                        value={`₹${split.fee}`}
                      />
                    )}
                    <div className="flex items-center justify-between border-t border-dashed border-border pt-2 text-body-lg font-extrabold text-foreground">
                      <span>To pay</span>
                      <span className="tabular-nums">₹{Math.round((payable + split.fee) * 100) / 100}</span>
                    </div>
                    {split.online > 0 && split.atCounter > 0 && (
                      <p className="text-small text-text-secondary">
                        ₹{split.chargedNow} now ({payment?.partialPercent}% advance) · ₹{split.atCounter} at the counter
                      </p>
                    )}
                  </div>}

                  {!addTo && totalSaved > 0 && (
                    <p className="flex items-center justify-center gap-1.5 rounded-xl bg-success-soft py-2 text-caption font-bold text-success">
                      🎉 You’re saving ₹{totalSaved} on this order
                    </p>
                  )}

                  {!addTo && quote && <NextRewardHint quote={quote} />}
                </>
              )}
            </div>

            <SheetFooter className="flex-row gap-2 border-t border-border px-5 py-4">
              <Button variant="ghost" className="shrink-0 px-3" onClick={() => onOpenChange(false)} disabled={checkout.isPending}>
                Add more
              </Button>
              <Button
                className="min-w-0 flex-1 px-3"
                onClick={() => void handlePlace()}
                isLoading={checkout.isPending || adding}
                disabled={!current || current.items.length === 0 || (!addTo && !addressReady) || notTaking}
              >
                {notTaking
                  ? 'Not taking orders'
                  : addTo
                    ? `Add to order ${addTo.token}${joining ? ` · ${formatRupees(joining.adds)}` : ''}`
                    : placeLabel(isAuthenticated, split.chargedNow, checkout.stage, payable, byUpi)}
              </Button>
            </SheetFooter>
        </>
      </SheetContent>
      <SignInDialog
        open={askSignIn}
        onOpenChange={setAskSignIn}
        reason="Sign in or create an account to order. Your cart stays right here."
        onSignedIn={() => {
          toast.success('You’re signed in. Check your order, then tap Place order.')
        }}
      />
    </Sheet>
  )
}

function BillRow({ label, value, saving }: { label: React.ReactNode; value: string; saving?: boolean }) {
  return (
    <div className={cn('flex items-center justify-between text-caption', saving ? 'font-semibold text-success' : 'text-text-secondary')}>
      <span>{label}</span>
      <span className="tabular-nums">{value}</span>
    </div>
  )
}
