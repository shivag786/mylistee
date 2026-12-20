import { useEffect, useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertTriangle, CheckCircle2, MessageCircle, Printer, ReceiptText, Wallet } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { errorText, finalBill, finalBillPreview, PAY_MESSAGE_KEY, type FinalBillResult } from '../payMessage'
import { useEditOrder } from '../hooks/useOrders'
import type { Order, OrderEditInput } from '../orderTypes'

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
 * skipped and says why. Then: collect the money right there.
 */
export function FinalBillButton({
  order,
  size = 'sm',
  className,
  onCollect,
  main,
}: {
  order: Order
  size?: 'sm' | 'md'
  className?: string
  /** The card's main action (dine-in): a filled button. */
  main?: boolean
  /** Opens the payment box for this order. */
  onCollect?: () => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <Button size={size} variant={main ? 'primary' : 'outline'} className={cn(main && 'font-extrabold', className)} leftIcon={<ReceiptText className="size-4" />} onClick={() => setOpen(true)}>
        Final bill
      </Button>
      {open && <FinalBillDialog order={order} onClose={() => setOpen(false)} onCollect={onCollect} />}
    </>
  )
}

export function FinalBillDialog({ order, onClose, onCollect }: { order: Order; onClose: () => void; onCollect?: () => void }) {
  const qc = useQueryClient()
  const print = usePrintOrder()
  const edit = useEditOrder()
  const preview = useQuery({ queryKey: ['owner', 'final-bill', order.id], queryFn: () => finalBillPreview(order.id), staleTime: 0 })

  const [discType, setDiscType] = useState<'percent' | 'amount'>(order.manualDiscountPercent != null || !order.manualDiscount ? 'percent' : 'amount')
  const [discValue, setDiscValue] = useState(
    order.manualDiscountPercent != null ? String(order.manualDiscountPercent) : order.manualDiscount ? String(order.manualDiscount) : '',
  )
  const [reason, setReason] = useState(order.discountReason ?? '')
  const [phone, setPhone] = useState('')
  const [doPrint, setDoPrint] = useState(true)
  const [doWhatsApp, setDoWhatsApp] = useState(false)
  const [busy, setBusy] = useState(false)
  const [done, setDone] = useState<FinalBillResult | null>(null)
  const [skipped, setSkipped] = useState<string | null>(null)

  // Start the switches where the shop's settings are.
  useEffect(() => {
    if (!preview.data) return
    setDoPrint(preview.data.print)
    setDoWhatsApp(preview.data.mode === 'auto' && !preview.data.whatsappBlocked)
  }, [preview.data])

  const p = preview.data
  const phoneDigits = phone.replace(/\D/g, '').slice(-10)
  const addingPhone = !order.hasMobile && phoneDigits.length === 10
  const noMobileOnly = p?.whatsappBlocked === 'This order has no customer mobile number.'
  // Off in Settings: no switch at all. Blocked: shown, off, with the reason as a tag.
  const waOff = !p || p.mode === 'off'
  const waBlocked = !waOff && !!p?.whatsappBlocked && !(noMobileOnly && addingPhone)
  const lowBalance = !!p?.shopPays && p.balance < p.price

  const oldDisc = order.manualDiscountPercent != null ? order.manualDiscountPercent : (order.manualDiscount ?? 0)
  const oldType = order.manualDiscountPercent != null || !order.manualDiscount ? 'percent' : 'amount'
  const discNum = Number(discValue || 0)
  const discBad = discValue !== '' && (Number.isNaN(discNum) || discNum < 0 || (discType === 'percent' && discNum > 100))
  const discChanged = discNum !== oldDisc || (discNum > 0 && (discType !== oldType || reason.trim() !== (order.discountReason ?? '')))
  const newDisc = discNum > 0 ? (discType === 'percent' ? (order.subtotal * Math.min(discNum, 100)) / 100 : Math.min(discNum, order.subtotal)) : 0
  const total = Math.max(0, order.total + (order.manualDiscount ?? 0) - newDisc)
  const due = Math.max(0, total - (order.total - (order.amountDue ?? order.total)))

  async function submit() {
    if (discBad || busy) return
    setBusy(true)
    try {
      // The discount and a new number go on the order first, so the bill carries them.
      const input: OrderEditInput = {}
      if (discChanged) input.discount = { type: discType, value: discNum, reason: reason.trim() || undefined }
      if (addingPhone) input.customerPhone = phoneDigits
      if (Object.keys(input).length) await edit.mutateAsync({ id: order.id, input })

      const res = await finalBill(order.id, { print: doPrint, whatsapp: !waOff && !waBlocked && doWhatsApp })
      if (doPrint) await print(res.order, 'bill')
      void qc.invalidateQueries({ queryKey: ['owner', 'orders'] })
      if (res.whatsapp) {
        void qc.invalidateQueries({ queryKey: PAY_MESSAGE_KEY })
        void qc.invalidateQueries({ queryKey: ['owner', 'whatsapp-wallet'] })
      }
      setSkipped(waBlocked ? (lowBalance ? 'WhatsApp skipped · low balance' : 'WhatsApp skipped · no mobile number') : null)
      setDone(res)
    } catch (err) {
      toast.error(errorText(err))
    } finally {
      setBusy(false)
    }
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            Final bill · #{order.token}
            {order.tableLabel ? <span className="ml-2 text-primary">· Table {order.tableLabel}</span> : null}
          </DialogTitle>
          <DialogDescription>{done ? 'The bill is ready.' : 'Add a discount if you want, check the total, then send the bill.'}</DialogDescription>
        </DialogHeader>

        {done ? (
          <div className="space-y-3">
            <div className="flex flex-col items-center gap-1 rounded-2xl bg-success-soft py-4 text-success">
              <CheckCircle2 className="size-8" aria-hidden />
              <p className="text-title font-extrabold">{money(done.order.total)}</p>
              <p className="text-caption font-semibold">Bill #{done.order.token} is final</p>
            </div>
            <div className="flex flex-wrap justify-center gap-1.5">
              <Tag tone={done.print && doPrint ? 'ok' : 'muted'} icon={<Printer className="size-3.5" />}>
                {doPrint ? 'Printed' : 'Not printed'}
              </Tag>
              {done.whatsapp ? (
                <Tag tone={done.whatsapp.sent ? 'ok' : 'warn'} icon={<MessageCircle className="size-3.5" />}>
                  {done.whatsapp.sent ? 'Sent on WhatsApp' : done.whatsapp.message}
                </Tag>
              ) : skipped ? (
                <Tag tone="warn" icon={<AlertTriangle className="size-3.5" />}>
                  {skipped}
                </Tag>
              ) : (
                !waOff && (
                  <Tag tone="muted" icon={<MessageCircle className="size-3.5" />}>
                    WhatsApp not sent
                  </Tag>
                )
              )}
            </div>
            {onCollect && (done.order.amountDue ?? done.order.total) > 0 && done.order.status === 'confirmed' ? (
              <div className="flex gap-2">
                <Button variant="outline" className="flex-1" onClick={onClose}>
                  Collect later
                </Button>
                <Button
                  variant="success"
                  className="flex-[2] font-extrabold"
                  leftIcon={<Wallet className="size-4" />}
                  autoFocus
                  onClick={() => {
                    onClose()
                    onCollect()
                  }}
                >
                  Collect {money(done.order.amountDue ?? done.order.total)}
                </Button>
              </div>
            ) : (
              <Button fullWidth onClick={onClose}>
                Done
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-4">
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

            <section className="space-y-1 rounded-xl bg-surface-muted/70 p-3 text-caption">
              <Line label="Items" value={money(order.subtotal)} />
              {(order.couponDiscount ?? 0) > 0 && <Line label={`Coupon ${order.couponCode ?? ''}`} value={`− ${money(order.couponDiscount ?? 0)}`} green />}
              {order.coinsUsed > 0 && <Line label="Coins" value={`− ${money(order.coinDiscount)}`} green />}
              {newDisc > 0 && <Line label={`Shop discount${discType === 'percent' ? ` ${discNum}%` : ''}`} value={`− ${money(newDisc)}`} green />}
              {order.deliveryFee > 0 && <Line label="Delivery" value={money(order.deliveryFee)} />}
              <p className="flex items-baseline justify-between border-t border-border pt-1.5 text-body font-extrabold text-foreground">
                <span>Total{discChanged ? <span className="ml-1 text-small font-medium text-text-muted">(about, tax worked out on send)</span> : null}</span>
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
                      {lowBalance ? `Skipped: low WhatsApp balance (${money(p!.balance)}). Recharge in Settings → WhatsApp.` : `Skipped: ${p!.whatsappBlocked}`}
                    </p>
                  )}
                  {noMobileOnly && (
                    <Input
                      inputMode="numeric"
                      value={phone}
                      onChange={(e) => {
                        setPhone(e.target.value.replace(/\D/g, '').slice(0, 10))
                        if (e.target.value.replace(/\D/g, '').length === 10 && !lowBalance) setDoWhatsApp(true)
                      }}
                      placeholder="Customer mobile, 10 digits"
                      aria-label="Customer mobile for WhatsApp"
                    />
                  )}
                </div>
              )}
            </section>

            <div className="flex gap-2">
              <Button variant="outline" className="flex-1" onClick={onClose}>
                Cancel
              </Button>
              <Button
                variant="success"
                className="flex-[2] font-extrabold"
                leftIcon={<ReceiptText className="size-4" />}
                isLoading={busy}
                disabled={discBad || preview.isLoading}
                onClick={() => void submit()}
              >
                Final bill · {money(total)}
              </Button>
            </div>
          </div>
        )}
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

function Tag({ tone, icon, children }: { tone: 'ok' | 'warn' | 'muted'; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <span
      className={cn(
        'inline-flex max-w-full items-center gap-1.5 rounded-full px-2.5 py-1 text-small font-semibold',
        tone === 'ok' && 'bg-success-soft text-success',
        tone === 'warn' && 'bg-warning-soft text-warning',
        tone === 'muted' && 'bg-surface-muted text-text-secondary',
      )}
    >
      {icon}
      <span className="min-w-0">{children}</span>
    </span>
  )
}
