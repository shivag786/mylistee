import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { saveBillingSettings, UPI_ID_PATTERN, type BillingSettings } from './upi'

/**
 * The shop's UPI ID and the pay-by-UPI QR switch — saved on the server, for
 * every device. An unpaid bill then prints a QR the customer scans to pay.
 */
export function UpiSettings({
  billing,
  shopName,
  onSaved,
}: {
  billing: BillingSettings | null
  shopName: string
  onSaved?: (b: BillingSettings) => void
}) {
  const qc = useQueryClient()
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
  const error =
    id && !UPI_ID_PATTERN.test(id)
      ? 'Enter a UPI ID like shopname@okaxis'
      : onBill && !id
        ? 'Add your UPI ID to print the QR'
        : null
  const changed =
    id !== (billing?.upiId ?? '') ||
    upiName.trim() !== (billing?.upiName ?? '') ||
    onBill !== (billing?.upiQrOnBill ?? false) ||
    withAmount !== (billing?.upiQrWithAmount ?? true)

  async function save() {
    setSaving(true)
    try {
      const saved = await saveBillingSettings({
        upiId: id || null,
        upiName: upiName.trim() || null,
        upiQrOnBill: onBill,
        upiQrWithAmount: withAmount,
      })
      qc.setQueryData(['pos-billing'], saved)
      onSaved?.(saved)
      toast.success('UPI settings saved')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : err instanceof Error ? err.message : MESSAGES.errors.generic)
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
        <Switch checked={onBill} onCheckedChange={setOnBill} aria-label="Print UPI QR on unpaid bills" />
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
        <Input
          id="pr-upi-name"
          value={upiName}
          maxLength={60}
          placeholder={`Optional, e.g. ${shopName}`}
          onChange={(e) => setUpiName(e.target.value)}
        />
      </div>
      <label className="flex items-center justify-between gap-3">
        <span className="text-caption font-semibold">Fill the bill amount in the QR</span>
        <Switch checked={withAmount} onCheckedChange={setWithAmount} aria-label="Fill the bill amount in the QR" />
      </label>
      <Button size="sm" className="w-full" disabled={!changed || Boolean(error)} isLoading={saving} onClick={() => void save()}>
        Save UPI settings
      </Button>
    </div>
  )
}
