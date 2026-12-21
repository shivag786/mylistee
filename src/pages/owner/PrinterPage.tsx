import { Bluetooth, Printer } from 'lucide-react'
import { PrinterSettingsPanel } from '@/features/pos/PrinterSettings'
import { useConnectedPrinter, usePrinterSettings } from '@/features/pos/printerStore'
import { cn } from '@/utils/cn'

/**
 * Printer (Orders menu): the same printer settings as the POS / Quick order
 * dialog, as its own page — easy to reach on a phone.
 */
export function PrinterPage() {
  const settings = usePrinterSettings()
  const live = useConnectedPrinter()
  const bt = settings.mode === 'bluetooth'
  const status = bt
    ? live
      ? `${live} · connected`
      : settings.btName
        ? `${settings.btName} · not connected`
        : 'No Bluetooth printer connected yet'
    : 'Browser print'

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <header className="flex items-center gap-3">
        <span
          className={cn(
            'grid size-11 shrink-0 place-items-center rounded-2xl',
            bt && live ? 'bg-success-soft text-success' : 'bg-primary-soft text-primary',
          )}
        >
          {bt ? (
            <Bluetooth className="size-5" aria-hidden />
          ) : (
            <Printer className="size-5" aria-hidden />
          )}
        </span>
        <div className="min-w-0">
          <h1 className="text-title font-bold text-foreground">Printer</h1>
          <p className="truncate text-caption text-text-secondary">
            {status} · saved on this computer or phone only
          </p>
        </div>
      </header>
      <div className="rounded-2xl border border-border bg-surface p-4">
        <PrinterSettingsPanel />
      </div>
    </div>
  )
}
