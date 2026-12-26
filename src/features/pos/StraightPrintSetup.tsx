import { CheckCircle2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { toast } from '@/utils/toast'
import { closeStraightOffer, setPrinterSettings, usePrinterSettings, useStraightOffer } from './printerStore'
import { paperLabel, printWidthCheck, type PrinterSettings } from './printing'
import { UsbPrinter } from './UsbPrinter'

/**
 * After a bill went through the print window on a Windows computer: how to do
 * away with that window. Once the printer is found, bills go straight to it.
 */
export function StraightPrintSetup() {
  const open = useStraightOffer()
  const settings = usePrinterSettings()
  const ready = settings.mode === 'usb' && settings.usbName

  /** The printer that shows up here is the one to use from now on. */
  const change = (patch: Partial<PrinterSettings>) =>
    setPrinterSettings({ ...settings, ...patch, ...(patch.usbName && { mode: 'usb' }) })

  return (
    <Dialog open={open} onOpenChange={(o) => !o && closeStraightOffer()}>
      <DialogContent className="max-h-[90dvh] max-w-md overflow-y-auto">
        <DialogHeader>
          <DialogTitle>{ready ? 'Done. No print window any more' : 'Print without this window'}</DialogTitle>
          <DialogDescription>
            {ready
              ? `Bills and KOTs now go straight to ${settings.usbName}, ${paperLabel(settings.paper)} paper.`
              : 'Set it up once on this computer, about 1 minute. Then every bill and KOT comes out by itself.'}
          </DialogDescription>
        </DialogHeader>
        <UsbPrinter settings={ready ? settings : { ...settings, usbName: null }} onChange={change} />
        <DialogFooter className="gap-2">
          {ready ? (
            <>
              <Button
                variant="outline"
                onClick={() =>
                  void printWidthCheck(settings).catch((err) =>
                    toast.error(err instanceof Error ? err.message : 'Could not print.'),
                  )
                }
              >
                Print a paper check
              </Button>
              <Button leftIcon={<CheckCircle2 className="size-4" />} onClick={() => closeStraightOffer()}>
                Done
              </Button>
            </>
          ) : (
            <>
              <Button variant="ghost" onClick={() => closeStraightOffer(true)}>
                Keep the print window
              </Button>
              <Button variant="outline" onClick={() => closeStraightOffer()}>
                Later
              </Button>
            </>
          )}
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
