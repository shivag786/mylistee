import { useEffect, useMemo, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { Banknote, CreditCard, NotebookPen, Smartphone, Split } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { cn } from '@/utils/cn'
import type { PaymentInput, PaymentMethodKey } from '@/features/owner/orderTypes'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { getBillingSettings, qrSvg, upiPayee, upiPayLink } from '@/features/pos/upi'

type Way = 'cod' | 'upi' | 'card' | 'credit'

const WAYS: { key: Way; label: string; icon: typeof Banknote }[] = [
  { key: 'cod', label: 'Cash', icon: Banknote },
  { key: 'upi', label: 'UPI', icon: Smartphone },
  { key: 'card', label: 'Card', icon: CreditCard },
  { key: 'credit', label: 'Khata', icon: NotebookPen },
]

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`
const round = (n: number) => Math.round(n * 100) / 100
const mobileOk = (s: string) => /^[6-9]\d{9}$/.test(s)

interface PaymentDialogProps {
  open: boolean
  /** What is left to collect. */
  amount: number
  onClose: () => void
  onConfirm: (payment: PaymentInput, print: boolean) => void
  busy?: boolean
  /** Offer "Save & print" next to "Save". */
  printable?: boolean
  /** The customer's mobile and name, when already known (for khata). */
  phone?: string | null
  name?: string | null
  /** Token or invoice no., written on the UPI payment. */
  billRef?: string
}

/**
 * Take a bill's payment: one way (cash / UPI / card / khata), or split
 * between them ("₹300 cash + rest UPI"). Khata needs the customer's mobile.
 */
export function PaymentDialog({ open, amount, onClose, onConfirm, busy, printable, phone, name, billRef }: PaymentDialogProps) {
  const [split, setSplit] = useState(false)
  const [one, setOne] = useState<Way | null>(null)
  const [parts, setParts] = useState<Record<Way, string>>({ cod: '', upi: '', card: '', credit: '' })
  const [kPhone, setKPhone] = useState('')
  const [kName, setKName] = useState('')

  useEffect(() => {
    if (!open) return
    setSplit(false)
    setOne(null)
    setParts({ cod: '', upi: '', card: '', credit: '' })
    setKPhone(phone ?? '')
    setKName(name ?? '')
  }, [open, phone, name])

  const values = Object.fromEntries(WAYS.map((w) => [w.key, round(Number(parts[w.key]) || 0)])) as Record<Way, number>
  const given = round(WAYS.reduce((s, w) => s + values[w.key], 0))
  const left = round(amount - given)
  const khata = split ? values.credit > 0 : one === 'credit'
  const phoneOk = mobileOk(kPhone)
  const ready = (split ? given > 0 && Math.abs(left) < 0.01 : one !== null) && (!khata || phoneOk)

  // The shop's UPI QR, shown as soon as UPI is picked, for the customer to scan.
  const { data: billing } = useQuery({ queryKey: ['pos-billing'], queryFn: () => getBillingSettings().catch(() => null), enabled: open, staleTime: 60_000 })
  const { data: business } = useOwnerBusiness()
  const payee = upiPayee(billing ?? undefined, business?.name ?? 'Shop')
  const upiAmount = split ? values.upi : one === 'upi' ? amount : 0
  const qr = useMemo(
    () => (payee && upiAmount > 0 ? `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(upiPayLink(payee, upiAmount, billRef ? `Bill ${billRef}` : undefined), 220))}` : null),
    [payee?.vpa, payee?.name, payee?.withAmount, upiAmount, billRef], // eslint-disable-line react-hooks/exhaustive-deps
  )

  function fillRest(way: Way) {
    const others = round(given - values[way])
    const rest = round(amount - others)
    setParts((p) => ({ ...p, [way]: rest > 0 ? String(rest) : '' }))
  }

  function confirm(print: boolean) {
    if (!ready) return
    const who = khata ? { customerPhone: kPhone, customerName: kName.trim() || undefined } : {}
    if (!split) return onConfirm({ paid: one as PaymentMethodKey, ...who }, print)
    const used = WAYS.filter((w) => values[w.key] > 0).map((w) => ({ method: w.key as PaymentMethodKey, amount: values[w.key] }))
    onConfirm(used.length === 1 ? { paid: used[0].method, ...who } : { payments: used, ...who }, print)
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Take payment · {money(amount)}</DialogTitle>
          <DialogDescription>One way, or split it — part cash, part UPI, part on khata.</DialogDescription>
        </DialogHeader>

        {!split ? (
          <div className="grid grid-cols-2 gap-2" role="radiogroup" aria-label="How was it paid">
            {WAYS.map((w) => (
              <button
                key={w.key}
                type="button"
                role="radio"
                aria-checked={one === w.key}
                onClick={() => setOne(w.key)}
                className={cn(
                  'flex min-h-14 items-center justify-center gap-2 rounded-2xl border-2 text-body font-bold transition-colors',
                  one === w.key ? 'border-primary bg-primary-soft text-primary' : 'border-border text-foreground hover:bg-surface-muted',
                )}
              >
                <w.icon className="size-5" aria-hidden /> {w.label}
              </button>
            ))}
          </div>
        ) : (
          <div className="space-y-2">
            {WAYS.map((w) => (
              <div key={w.key} className="flex items-center gap-2">
                <Label htmlFor={`pay-${w.key}`} className="flex w-20 shrink-0 items-center gap-1.5 text-caption font-semibold">
                  <w.icon className="size-4 text-text-muted" aria-hidden /> {w.label}
                </Label>
                <div className="relative flex-1">
                  <span className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-text-muted">₹</span>
                  <Input
                    id={`pay-${w.key}`}
                    inputMode="decimal"
                    value={parts[w.key]}
                    placeholder="0"
                    className="pl-7"
                    onChange={(e) => setParts((p) => ({ ...p, [w.key]: e.target.value.replace(/[^\d.]/g, '') }))}
                  />
                </div>
                <Button type="button" size="sm" variant="outline" onClick={() => fillRest(w.key)} disabled={left <= 0 && values[w.key] === 0}>
                  Rest
                </Button>
              </div>
            ))}
            <p className={cn('text-right text-caption font-bold', Math.abs(left) < 0.01 ? 'text-success' : 'text-destructive')} aria-live="polite">
              {Math.abs(left) < 0.01 ? '✓ Adds up' : left > 0 ? `${money(left)} still to take` : `${money(-left)} too much`}
            </p>
          </div>
        )}

        <button
          type="button"
          onClick={() => setSplit((s) => !s)}
          className="inline-flex items-center gap-1.5 self-start text-caption font-semibold text-primary hover:underline"
        >
          <Split className="size-4" aria-hidden /> {split ? 'Pay one way instead' : 'Split between cash / UPI / card / khata'}
        </button>

        {qr && payee && (
          <div className="flex items-center gap-3 rounded-xl border border-indigo-200 bg-indigo-50 p-3">
            <img src={qr} alt={`UPI QR to pay ${money(upiAmount)}`} className="size-28 shrink-0 rounded-lg border border-border bg-white p-1" />
            <div className="min-w-0 text-caption">
              <p className="font-bold text-indigo-900">Scan & pay {payee.withAmount ? money(upiAmount) : ''} by UPI</p>
              <p className="truncate text-indigo-800">{payee.name}</p>
              <p className="truncate text-small text-indigo-700">{payee.vpa}</p>
              <p className="mt-1 text-small text-text-secondary">Save once the money shows in your UPI app.</p>
            </div>
          </div>
        )}

        {khata && (
          <div className="space-y-2 rounded-xl border border-warning/40 bg-warning-soft p-3">
            <p className="text-caption font-bold text-foreground">
              Khata (udhaar){split ? ` · ${money(values.credit)}` : ` · ${money(amount)}`}
            </p>
            <div className="grid grid-cols-2 gap-2">
              <div className="space-y-1">
                <Label htmlFor="khata-phone">Mobile *</Label>
                <Input id="khata-phone" inputMode="numeric" value={kPhone} placeholder="10 digits" onChange={(e) => setKPhone(e.target.value.replace(/\D/g, '').slice(0, 10))} />
              </div>
              <div className="space-y-1">
                <Label htmlFor="khata-name">Name</Label>
                <Input id="khata-name" value={kName} maxLength={80} onChange={(e) => setKName(e.target.value)} />
              </div>
            </div>
            {!phoneOk && <p className="text-small text-text-secondary">Khata is kept by mobile number.</p>}
          </div>
        )}

        <DialogFooter className="gap-2">
          <Button
            variant={printable ? 'outline' : 'primary'}
            className={cn(!printable && 'w-full')}
            onClick={() => confirm(false)}
            disabled={!ready || (!!printable && busy)}
            isLoading={!printable && busy}
          >
            Save
          </Button>
          {printable && (
            <Button onClick={() => confirm(true)} disabled={!ready} isLoading={busy}>
              Save &amp; print
            </Button>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
