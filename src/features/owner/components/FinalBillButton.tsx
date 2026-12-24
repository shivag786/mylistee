import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { AlertTriangle, MessageCircle, Phone, Printer, ReceiptText, User } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { toast } from '@/utils/toast'
import { useAccess } from '@/features/owner/staffAccess'
import { cn } from '@/utils/cn'
import { errorText, finalBill, finalBillCustomer, finalBillPreview, PAY_MESSAGE_KEY } from '../payMessage'
import { useEditOrder } from '../hooks/useOrders'
import type { Order, OrderEditInput } from '../orderTypes'
import { BillCoupons } from './BillCoupons'

const money = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`
const QUICK = [
  { type: 'percent', value: 5 },
  { type: 'percent', value: 10 },
  { type: 'amount', value: 20 },
  { type: 'amount', value: 50 },
] as const

/**
 * "Final bill" — the table asked for the bill. Opens a box first: give a
 * discount if the shop wants, see the total, choose print and WhatsApp
 * (as set in Settings → Orders & payment), then send. WhatsApp goes only
 * when it can (a mobile number, enough WhatsApp balance); otherwise it is
 * skipped and says why. Then the box closes: the table/order shows ₹ Collect.
 */
export function FinalBillButton({
  order,
  size = 'sm',
  className,
  main,
}: {
  order: Order
  size?: 'sm' | 'md'
  className?: string
  /** The card's main action (dine-in): a filled button. */
  main?: boolean
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size={size} variant={main ? 'primary' : 'outline'} className={cn(main && 'font-extrabold', className)} leftIcon={<ReceiptText className="size-4" />} onClick={() => setOpen(true)}>
        Final bill
      </Button>
      {open && <FinalBillDialog order={order} onClose={() => setOpen(false)} />}
    </>
  )
}

export function FinalBillDialog({ order, onClose }: { order: Order; onClose: () => void }) {
  const qc = useQueryClient()
  const print = usePrintOrder()
  const { can } = useAccess()
  const edit = useEditOrder()
  const preview = useQuery({ queryKey: ['owner', 'final-bill', order.id], queryFn: () => finalBillPreview(order.id), staleTime: 0 })

  const [discType, setDiscType] = useState<'percent' | 'amount'>(order.manualDiscountPercent != null || !order.manualDiscount ? 'percent' : 'amount')
  const [discValue, setDiscValue] = useState(
    order.manualDiscountPercent != null ? String(order.manualDiscountPercent) : order.manualDiscount ? String(order.manualDiscount) : '',
  )
  const [reason, setReason] = useState(order.discountReason ?? '')
  const startPhone = (order.deliveryPhone ?? '').replace(/\D/g, '').slice(-10)
  const [phone, setPhone] = useState(startPhone)
  const [coupon, setCoupon] = useState<string | null>(order.couponCode ?? null)
  // Null until the owner types: an old customer's name fills in by itself.
  const [typedName, setTypedName] = useState<string | null>(null)
  const [doPrint, setDoPrint] = useState(true)
  const [doWhatsApp, setDoWhatsApp] = useState(false)
  const [busy, setBusy] = useState(false)

  // Start the switches where the shop's settings are.
  useEffect(() => {
    if (!preview.data) return
    setDoPrint(preview.data.print)
    setDoWhatsApp(preview.data.mode === 'auto' && !preview.data.whatsappBlocked)
  }, [preview.data])

  const p = preview.data
  // An order from the customer's own Listee account keeps its name and number.
  const locked = order.source !== 'counter' && !!order.hasMobile
  const phoneOk = /^[6-9]\d{9}$/.test(phone)
  const phoneBad = !locked && phone !== '' && !phoneOk && phone !== startPhone
  const phoneChanged = !locked && phone !== startPhone && (phoneOk || phone === '')
  const known = useQuery({
    queryKey: ['owner', 'final-bill-customer', order.id, order.total, locked ? '' : phone],
    queryFn: () => finalBillCustomer(order.id, locked ? undefined : phone),
    enabled: locked || phoneOk,
    // A coupon can be used on another bill meanwhile: always ask again.
    staleTime: 0,
    retry: false,
  })
  const oldName = locked || phoneOk ? (known.data?.name ?? null) : null
  const name = typedName ?? (phoneChanged ? oldName : null) ?? order.customerName ?? oldName ?? ''
  const coupons = locked || phoneOk ? (known.data?.coupons ?? []) : []
  const applied = coupon
    ? { code: coupon, saves: coupons.find((c) => c.code === coupon)?.saves ?? (coupon === order.couponCode ? (order.couponDiscount ?? 0) : 0) }
    : null
  const couponChanged = (coupon ?? '') !== (order.couponCode ?? '')
  const noMobileOnly = p?.whatsappBlocked === 'This order has no customer mobile number.'
  // Off in Settings: no switch at all. Blocked: shown, off, with the reason as a tag.
  const waOff = !p || p.mode === 'off'
  const noPhone = !locked && !phoneOk && !(order.hasMobile && phone === startPhone && phone === '')
  const waBlocked = !waOff && (noPhone || (!!p?.whatsappBlocked && !noMobileOnly))
  const lowBalance = !!p?.shopPays && p.balance < p.price

  const oldDisc = order.manualDiscountPercent != null ? order.manualDiscountPercent : (order.manualDiscount ?? 0)
  const oldType = order.manualDiscountPercent != null || !order.manualDiscount ? 'percent' : 'amount'
  // One discount at a time: with a coupon on, the shop's own stays off.
  const discNum = coupon ? 0 : Number(discValue || 0)
  const discBad = !coupon && discValue !== '' && (Number.isNaN(discNum) || discNum < 0 || (discType === 'percent' && discNum > 100))
  const discChanged = discNum !== oldDisc || (discNum > 0 && (discType !== oldType || reason.trim() !== (order.discountReason ?? '')))
  // The shop's own bill offer steps aside for a coupon, and returns without it.
  const billOffer = coupon ? 0 : order.couponCode ? (known.data?.billOffer ?? 0) : (order.billDiscount ?? 0)
  const discBase = Math.max(0, order.subtotal - billOffer)
  const newDisc = discNum > 0 ? (discType === 'percent' ? (discBase * Math.min(discNum, 100)) / 100 : Math.min(discNum, discBase)) : 0
  const before = order.total + (order.manualDiscount ?? 0) + (order.couponDiscount ?? 0) + (order.billDiscount ?? 0)
  const total = Math.max(0, before - billOffer - (applied?.saves ?? 0) - newDisc)
  const due = Math.max(0, total - (order.total - (order.amountDue ?? order.total)))

  async function submit() {
    if (discBad || phoneBad || busy) return
    setBusy(true)
    try {
      // The discount and a new number go on the order first, so the bill carries them.
      const input: OrderEditInput = {}
      if (couponChanged) input.couponCode = coupon ?? ''
      if (discChanged) input.discount = { type: discType, value: discNum, reason: reason.trim() || undefined }
      if (phoneChanged) input.customerPhone = phone
      if (!locked && name.trim() !== (order.customerName ?? '').trim()) input.customerName = name.trim()
      if (Object.keys(input).length) await edit.mutateAsync({ id: order.id, input })

      const res = await finalBill(order.id, { print: doPrint, whatsapp: !waOff && !waBlocked && doWhatsApp })
      if (doPrint) await print(res.order, 'bill')
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      if (res.whatsapp) {
        void qc.invalidateQueries({ queryKey: PAY_MESSAGE_KEY })
        void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
      }
      // Done: a short note, and back to the screen (it shows ₹ Collect).
      const where = res.order.tableLabel ? `Table ${res.order.tableLabel}` : `#${res.order.token}`
      toast.success(`${where} · bill ${money(res.order.total)} ${doPrint ? 'printed' : 'ready'}`)
      if (res.whatsapp) {
        if (res.whatsapp.sent) toast.success('Bill sent on WhatsApp')
        else toast.warning(res.whatsapp.message)
      } else if (waBlocked && doWhatsApp) {
        toast.warning(noPhone ? 'WhatsApp skipped · no mobile number' : 'WhatsApp skipped · low balance')
      }
      onClose()
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] overflow-y-auto px-4 pb-0 sm:max-w-lg sm:px-6">
        <DialogHeader>
          <DialogTitle>
            Final bill · #{order.token}
            {order.tableLabel ? <span className="ml-2 text-primary">· Table {order.tableLabel}</span> : null}
          </DialogTitle>
          <DialogDescription>Add the customer, apply their coupon or a discount, then send the bill.</DialogDescription>
        </DialogHeader>

          <div className="min-w-0 space-y-4">
            <section className="space-y-1.5" aria-label="Customer">
              <div className="grid grid-cols-2 gap-2">
                <div className="min-w-0 space-y-1">
                  <label htmlFor="fb-phone" className="flex items-center gap-1.5 text-caption font-bold">
                    <Phone className="size-3.5 shrink-0 text-primary" aria-hidden /> Mobile
                  </label>
                  <Input
                    id="fb-phone"
                    inputMode="numeric"
                    autoComplete="off"
                    value={phone}
                    disabled={locked}
                    aria-invalid={phoneBad}
                    onChange={(e) => {
                      const next = e.target.value.replace(/\D/g, '').slice(0, 10)
                      setPhone(next)
                      // A coupon is one customer's: another number starts without it.
                      setCoupon(next === startPhone ? (order.couponCode ?? null) : null)
                      if (!order.hasMobile && next.length === 10 && !lowBalance) setDoWhatsApp(true)
                    }}
                    placeholder={locked ? 'Listee account' : '10 digits'}
                  />
                </div>
                <div className="min-w-0 space-y-1">
                  <label htmlFor="fb-name" className="flex items-center gap-1.5 text-caption font-bold">
                    <User className="size-3.5 shrink-0 text-primary" aria-hidden /> Name
                  </label>
                  <Input
                    id="fb-name"
                    value={name}
                    maxLength={80}
                    autoComplete="off"
                    disabled={locked}
                    onChange={(e) => setTypedName(e.target.value)}
                    placeholder="Optional"
                  />
                </div>
              </div>
              {phoneBad && phone.length === 10 && <p className="text-small text-destructive">An Indian mobile starts with 6, 7, 8 or 9.</p>}
              {phoneBad && phone.length < 10 && <p className="text-small text-text-muted">{phone.length}/10 digits</p>}
              {phoneChanged && oldName && (
                <motion.p initial={{ opacity: 0, y: -4 }} animate={{ opacity: 1, y: 0 }} role="status" className="text-small font-semibold text-success">
                  ✓ Old customer · {oldName}
                </motion.p>
              )}
              {known.isError && <p className="text-small text-warning">Could not check this customer&apos;s coupons. You can still make the bill.</p>}
            </section>

            {(coupons.length > 0 || applied) && (
              <BillCoupons
                coupons={coupons}
                applied={applied}
                onApply={(code) => {
                  setCoupon(code)
                  setDiscValue('')
                  setReason('')
                }}
                onRemove={() => setCoupon(null)}
              />
            )}

            <ul className="max-h-36 space-y-0.5 overflow-y-auto rounded-xl border border-border p-2.5 text-caption">
              {order.items.map((i, k) => (
                <li key={k} className="flex justify-between gap-2">
                  <span className="min-w-0 truncate">
                    {i.quantity}× {i.name}
                  </span>
                  <span className="shrink-0 text-text-secondary">{money(i.lineTotal)}</span>
                </li>
              ))}
            </ul>

            {coupon ? (
              <p className="rounded-xl bg-surface-muted/70 px-3 py-2.5 text-caption text-text-secondary">
                <b className="text-foreground">Shop discount is off.</b> Only one discount works at a time. Remove the coupon to give your own.
              </p>
            ) : !can('discount') ? null : (
            <section className="space-y-2">
              <p className="text-caption font-bold">
                Shop discount <span className="font-normal text-text-secondary">(optional)</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                <div className="inline-flex rounded-xl border border-border p-0.5">
                  {(['percent', 'amount'] as const).map((t) => (
                    <button
                      key={t}
                      type="button"
                      onClick={() => setDiscType(t)}
                      aria-pressed={discType === t}
                      className={cn('rounded-lg px-3 py-1.5 text-caption font-bold', discType === t ? 'bg-primary text-primary-foreground' : 'text-text-secondary')}
                    >
                      {t === 'percent' ? '%' : '₹'}
                    </button>
                  ))}
                </div>
                <Input
                  className="w-20"
                  inputMode="decimal"
                  value={discValue}
                  onChange={(e) => setDiscValue(e.target.value.replace(/[^\d.]/g, ''))}
                  placeholder="0"
                  aria-label={discType === 'percent' ? 'Discount percent' : 'Discount amount'}
                  aria-invalid={discBad}
                />
                {QUICK.map((d) => (
                  <button
                    key={`${d.type}${d.value}`}
                    type="button"
                    onClick={() => {
                      setDiscType(d.type)
                      setDiscValue(String(d.value))
                    }}
                    className="rounded-full border border-border px-2.5 py-1 text-small font-semibold text-text-secondary hover:border-primary hover:text-primary"
                  >
                    {d.type === 'percent' ? `${d.value}%` : `₹${d.value}`}
                  </button>
                ))}
                {discValue && (
                  <button type="button" onClick={() => setDiscValue('')} className="text-small text-text-muted underline">
                    None
                  </button>
                )}
              </div>
              {discNum > 0 && (
                <Input value={reason} maxLength={120} onChange={(e) => setReason(e.target.value)} placeholder="Reason (optional), e.g. regular customer" aria-label="Discount reason" />
              )}
              {discBad && <p className="text-small text-destructive">A percent discount can be up to 100.</p>}
            </section>
            )}

            <section className="space-y-1 rounded-xl bg-surface-muted/70 p-3 text-caption">
              <Line label="Items" value={money(order.subtotal)} />
              {billOffer > 0 && <Line label="Bill offer" value={`− ${money(billOffer)}`} green />}
              {applied && <Line label={`Coupon ${applied.code}`} value={`− ${money(applied.saves)}`} green />}
              {order.coinsUsed > 0 && <Line label="Coins" value={`− ${money(order.coinDiscount)}`} green />}
              {newDisc > 0 && <Line label={`Shop discount${discType === 'percent' ? ` ${discNum}%` : ''}`} value={`− ${money(newDisc)}`} green />}
              {order.deliveryFee > 0 && <Line label="Delivery" value={money(order.deliveryFee)} />}
              <p className="flex items-baseline justify-between border-t border-border pt-1.5 text-body font-extrabold text-foreground">
                <span>Total{(discChanged || couponChanged) && order.tax ? <span className="ml-1 text-small font-medium text-text-muted">(about, tax worked out on send)</span> : null}</span>
                <span className="text-title">{money(total)}</span>
              </p>
              {due < total && <Line label="Left to pay" value={money(due)} />}
            </section>

            <section className="space-y-2">
              <label className="flex items-center gap-3 rounded-xl border border-border px-3 py-2.5">
                <Printer className="size-4 text-text-muted" aria-hidden />
                <span className="flex-1 text-caption font-semibold">Print the bill</span>
                <Switch checked={doPrint} onCheckedChange={setDoPrint} aria-label="Print the bill" />
              </label>
              {!waOff && (
                <div className={cn('space-y-2 rounded-xl border px-3 py-2.5', waBlocked ? 'border-warning/40 bg-warning-soft/40' : 'border-border')}>
                  <label className="flex items-center gap-3">
                    <MessageCircle className="size-4 text-success" aria-hidden />
                    <span className="flex-1 text-caption font-semibold">
                      Send on WhatsApp
                      {p && p.shopPays && <span className="ml-1 font-normal text-text-muted">· {money(p.price)} from balance {money(p.balance)}</span>}
                    </span>
                    <Switch checked={doWhatsApp && !waBlocked} disabled={waBlocked} onCheckedChange={setDoWhatsApp} aria-label="Send the bill on WhatsApp" />
                  </label>
                  {waBlocked && (
                    <p className="flex items-start gap-1.5 text-small font-semibold text-warning">
                      <AlertTriangle className="mt-px size-3.5 shrink-0" aria-hidden />
                      {noPhone ? 'Skipped: add the customer mobile above.' : lowBalance ? `Skipped: low WhatsApp balance (${money(p!.balance)}). Recharge in Settings → WhatsApp.` : `Skipped: ${p!.whatsappBlocked}`}
                    </p>
                  )}
                </div>
              )}
            </section>

            {/* In reach however long the coupon list is. */}
            <div className="sticky bottom-0 -mx-4 flex gap-2 border-t border-border bg-background px-4 py-3 sm:-mx-6 sm:px-6">
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="success"
                className="flex-[2] font-extrabold"
                leftIcon={<ReceiptText className="size-4" />}
                isLoading={busy}
                disabled={discBad || phoneBad || preview.isLoading}
                onClick={() => void submit()}
              >
                Final bill · {money(total)}
              </Button>
            </div>
          </div>
      </DialogContent>
    </Dialog>
  )
}

function Line({ label, value, green }: { label: string; value: string; green?: boolean }) {
  return (
    <p className={cn('flex justify-between', green ? 'text-success' : 'text-text-secondary')}>
      <span>{label}</span>
      <span className="font-semibold">{value}</span>
    </p>
  )
}
