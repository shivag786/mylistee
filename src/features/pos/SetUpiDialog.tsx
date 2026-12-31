import { useMemo, useState, type FormEvent } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Lock, QrCode } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MESSAGES } from '@/constants/messages'
import { useSaveUpi } from '@/features/owner/payWays'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { qrSvg, UPI_ID_PATTERN, upiPayLink } from './upi'

/** What the test QR asks for, whatever the bill: enough to see the right name. */
const TEST_RUPEES = 10

/**
 * "Set your UPI": the UPI ID, a ₹10 QR to try it, and the owner's login PIN.
 * The one place a shop's UPI ID changes, so money never quietly goes elsewhere.
 */
export function SetUpiDialog({
  upiId,
  upiName,
  shopName,
  onClose,
}: {
  upiId: string | null
  upiName: string | null
  shopName: string
  onClose: () => void
}) {
  const save = useSaveUpi()
  const [id, setId] = useState(upiId ?? '')
  const [name, setName] = useState(upiName ?? '')
  const [pin, setPin] = useState('')
  const [pinError, setPinError] = useState<string | null>(null)
  const clean = id.trim().toLowerCase()
  const valid = UPI_ID_PATTERN.test(clean)
  const newId = clean !== (upiId ?? '')
  const qr = useMemo(
    () =>
      valid
        ? `data:image/svg+xml;utf8,${encodeURIComponent(qrSvg(upiPayLink({ vpa: clean, name: name.trim() || shopName, withAmount: true }, TEST_RUPEES, 'Test'), 200))}`
        : null,
    [valid, clean, name, shopName],
  )

  function send(next: string | null, done: string) {
    setPinError(null)
    save.mutate(
      { upiId: next, upiName: next ? name.trim() || null : null, pin },
      {
        onSuccess: () => {
          toast.success(done)
          onClose()
        },
        onError: (err) => {
          const text = err instanceof ApiError ? err.reason : MESSAGES.errors.generic
          if (/PIN|attempt|minute/i.test(text)) setPinError(text)
          else toast.error(text)
        },
      },
    )
  }

  function submit(e: FormEvent) {
    e.preventDefault()
    if (valid) send(clean, 'Your UPI is saved. Customers can pay it now.')
  }

  return (
    <Dialog open onOpenChange={(o) => !o && !save.isPending && onClose()}>
      <DialogContent className="max-h-[92dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Set your UPI</DialogTitle>
          <DialogDescription>Customers pay this UPI ID. The money goes straight to your bank.</DialogDescription>
        </DialogHeader>
        <form onSubmit={submit} className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="set-upi-id">UPI ID</Label>
            <Input
              id="set-upi-id"
              value={id}
              autoComplete="off"
              autoCapitalize="none"
              spellCheck={false}
              placeholder="e.g. shopname@okaxis"
              aria-invalid={Boolean(clean) && !valid}
              onChange={(e) => setId(e.target.value.replace(/\s/g, ''))}
            />
            <p className={cn('text-small', clean && !valid ? 'text-destructive' : 'text-text-secondary')}>
              {clean && !valid ? 'Enter a UPI ID like shopname@okaxis' : 'Written under your PhonePe / Paytm / GPay QR sticker.'}
            </p>
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="set-upi-name">Name the customer sees</Label>
            <Input id="set-upi-name" value={name} maxLength={60} placeholder={`Optional, e.g. ${shopName}`} onChange={(e) => setName(e.target.value)} />
          </div>

          <div className="flex items-center gap-3 rounded-2xl bg-gold/15 p-3">
            <span className="grid size-28 shrink-0 place-items-center overflow-hidden rounded-xl bg-white">
              <AnimatePresence mode="wait" initial={false}>
                {qr ? (
                  <motion.img key="qr" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} src={qr} alt={`Test QR for ₹${TEST_RUPEES} to ${clean}`} className="size-28" />
                ) : (
                  <motion.span key="none" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
                    <QrCode className="size-10 text-slate-300" aria-hidden />
                  </motion.span>
                )}
              </AnimatePresence>
            </span>
            <span className="min-w-0">
              <span className="block font-bold text-foreground">Test QR, always ₹{TEST_RUPEES}</span>
              <span className="block text-caption text-text-secondary">
                {qr ? 'Scan with your own phone. The right name must show. You need not pay.' : 'Type your UPI ID to see it.'}
              </span>
            </span>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="set-upi-pin">Your login PIN</Label>
            <Input
              id="set-upi-pin"
              type="password"
              inputMode="numeric"
              autoComplete="off"
              maxLength={12}
              value={pin}
              aria-invalid={Boolean(pinError)}
              onChange={(e) => {
                setPin(e.target.value.replace(/\D/g, ''))
                setPinError(null)
              }}
            />
            {pinError && <p className="text-small text-destructive">{pinError}</p>}
          </div>

          <p className="flex items-start gap-2 rounded-xl bg-primary-soft px-3 py-2.5 text-caption text-foreground">
            <Lock className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden />
            Only the owner can change this. You get an alert on every change.
          </p>

          <Button type="submit" fullWidth disabled={!valid || (newId && !pin)} isLoading={save.isPending}>
            Save and turn on UPI
          </Button>
          {upiId && (
            <Button
              type="button"
              variant="ghost"
              size="md"
              fullWidth
              className="text-destructive"
              disabled={!pin || save.isPending}
              onClick={() => send(null, 'Your UPI ID is removed')}
            >
              Remove my UPI ID
            </Button>
          )}
        </form>
      </DialogContent>
    </Dialog>
  )
}
