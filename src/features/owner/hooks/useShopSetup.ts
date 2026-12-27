import { useState } from 'react'
import { ROUTES } from '@/constants/routes'
import { useDashboard } from '@/features/owner/hooks/useOwner'
import { useAccess } from '@/features/owner/staffAccess'
import { usePrinterSettings } from '@/features/pos/printerStore'
import { storage } from '@/utils/storage'

export interface SetupStep {
  key: 'gst' | 'printer' | 'menu' | 'timings' | 'qr'
  label: string
  hint: string
  action: string
  to: string
  done: boolean
}

/** This device prints nothing: the owner said so. */
const NO_PRINTER_KEY = 'listee.noPrinter'

/** What this shop still has to set up, for the owner; null while unknown and for staff. */
export function useShopSetup(): { steps: SetupStep[]; skipPrinter: () => void } | null {
  const { isStaff } = useAccess()
  const { data } = useDashboard()
  const printer = usePrinterSettings()
  const [noPrinter, setNoPrinter] = useState(() => storage.get(NO_PRINTER_KEY) === '1')
  const setup = data?.setup
  if (isStaff || !setup) return null

  const R = ROUTES.owner
  return {
    steps: [
      { key: 'gst', label: 'GST', hint: 'Do you have a GST number?', action: 'Answer', to: R.gst, done: setup.gst },
      {
        key: 'printer',
        label: 'Printer',
        hint: 'For bills and kitchen slips',
        action: 'Connect',
        to: R.printer,
        done: noPrinter || Boolean(printer.usbName || printer.btName),
      },
      { key: 'menu', label: 'Menu', hint: 'Add your first item', action: 'Add', to: `${R.products}?add=1`, done: setup.menu },
      { key: 'timings', label: 'Timings', hint: 'When your shop opens and closes', action: 'Set', to: R.profile, done: setup.timings },
      { key: 'qr', label: 'QR code', hint: 'Print it for your tables and counter', action: 'Open', to: R.qr, done: setup.qr },
    ],
    skipPrinter: () => {
      storage.set(NO_PRINTER_KEY, '1')
      setNoPrinter(true)
    },
  }
}
