import { Bluetooth, Printer } from 'lucide-react'
import { PrinterSettingsPanel } from '@/features/pos/PrinterSettings'
import { useConnectedPrinter, usePrinterSettings } from '@/features/pos/printerStore'
import { SettingsHeader } from '@/features/owner/components/SettingsHeader'
import { usePageTitle } from '@/hooks/usePageTitle'

/**
 * Printer (Settings → Printer): the same printer settings as the POS / Quick
 * order dialog, as its own page — easy to reach on a phone.
 */
export function PrinterPage() {
  usePageTitle('Printer')
  const settings = usePrinterSettings()
  const live = useConnectedPrinter()
  const bt = settings.mode === 'bluetooth'
  const status = bt
    ? live
      ? `${live} · connected`
      : settings.btName
        ? `${settings.btName} · not connected`
        : 'No Bluetooth printer connected yet'
    : settings.mode === 'usb'
      ? (settings.usbName ?? 'No USB printer picked yet')
      : 'Browser print'

  return (
    <div className="mx-auto max-w-xl space-y-4">
      <SettingsHeader
        title="Printer"
        hint={`${status} · saved on this computer or phone only`}
        icon={bt ? <Bluetooth className="size-5" aria-hidden /> : <Printer className="size-5" aria-hidden />}
      />
      <div className="rounded-2xl border border-border bg-surface p-4">
        <PrinterSettingsPanel />
      </div>
    </div>
  )
}
