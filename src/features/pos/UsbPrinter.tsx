import { useEffect } from 'react'
import { useQuery } from '@tanstack/react-query'
import { motion } from 'framer-motion'
import { Check, Download, Printer, RefreshCw } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/feedback/Spinner'
import { cn } from '@/utils/cn'
import { LISTEE_PRINT_DOWNLOAD, listeePrintStatus, onWindows, reachBlocked, type WindowsPrinter } from './listeePrint'
import { paperOf, pickReceiptPrinter, type PrinterSettings } from './printing'

const FOUND_EVERY_MS = 15_000
const LOOK_EVERY_MS = 3_000

const STEPS = [
  'Download the small Listee Print file and open it. No password is needed.',
  'If Windows says “Windows protected your PC”, tap More info, then Run anyway. It says this for new programs.',
  'If Chrome asks to reach apps on this device, tap Allow. Your printer then shows here by itself.',
]

/**
 * A USB (or any other Windows) printer through the Listee Print program:
 * installs it the first time, then finds the receipt printer and its paper.
 */
export function UsbPrinter({
  settings,
  onChange,
}: {
  settings: PrinterSettings
  onChange: (patch: Partial<PrinterSettings>) => void
}) {
  const windows = onWindows()
  const status = useQuery({
    queryKey: ['listee-print'],
    queryFn: ({ signal }) => listeePrintStatus(signal),
    enabled: windows,
    retry: false,
    // Until it is installed, keep looking, so it shows up by itself.
    refetchInterval: (q) => (q.state.status === 'success' ? FOUND_EVERY_MS : LOOK_EVERY_MS),
  })
  const blocked = useQuery({
    queryKey: ['listee-print', 'blocked'],
    queryFn: reachBlocked,
    enabled: windows && status.isError,
    refetchInterval: LOOK_EVERY_MS,
  })
  const printers = status.isError ? undefined : status.data?.printers

  // First time here: the receipt printer and its paper pick themselves.
  useEffect(() => {
    if (!printers || settings.usbName) return
    const found = pickReceiptPrinter(printers)
    if (found) onChange({ usbName: found.name, paper: found.paper })
  }, [printers, settings.usbName, onChange])

  function pick(p: WindowsPrinter) {
    const paper = paperOf(p)
    onChange({ usbName: p.name, ...(paper && { paper }) })
  }

  if (!windows) {
    return (
      <p className="rounded-xl bg-warning-soft p-3 text-small text-foreground">
        This works on a Windows computer. Here, use Bluetooth or Browser print.
      </p>
    )
  }
  if (status.isPending) {
    return (
      <div className="flex items-center gap-3 rounded-xl border border-border p-3 text-caption text-text-secondary">
        <Spinner size={20} label="Looking for printers" /> Looking for printers…
      </div>
    )
  }

  if (!printers) {
    return (
      <motion.div
        initial={{ opacity: 0, y: 6 }}
        animate={{ opacity: 1, y: 0 }}
        className="space-y-3 rounded-xl border border-border p-3"
      >
        {blocked.data ? (
          <p className="text-caption text-foreground">
            <b>Chrome is blocking the printer.</b> Tap the icon left of the address (listee.org), allow access to apps on
            this device, and reload the page.
          </p>
        ) : (
          <>
            <p className="text-caption font-bold text-foreground">Add your printer to Listee, once on this computer</p>
            <ol className="space-y-2">
              {STEPS.map((step, i) => (
                <li key={step} className="flex gap-2 text-small text-text-secondary">
                  <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary-soft font-bold text-primary">
                    {i + 1}
                  </span>
                  {step}
                </li>
              ))}
            </ol>
            <Button asChild size="sm">
              <a href={LISTEE_PRINT_DOWNLOAD} download>
                <Download className="size-4" aria-hidden /> Download for Windows
              </a>
            </Button>
            <p className="flex items-center gap-2 text-small text-text-muted" role="status">
              <RefreshCw className="size-3.5 animate-spin motion-reduce:animate-none" aria-hidden />
              Waiting for Listee Print. Already installed? Open it from the Start menu.
            </p>
          </>
        )}
      </motion.div>
    )
  }

  const gone = settings.usbName && !printers.some((p) => p.name === settings.usbName)
  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-2 rounded-xl border border-border p-3"
    >
      <p className="text-caption font-bold text-foreground">
        {settings.usbName && !gone ? 'Bills print here, with no print window' : 'Pick your receipt printer'}
      </p>
      {gone && <p className="text-small text-danger">“{settings.usbName}” is not on this computer any more.</p>}
      {printers.length === 0 && (
        <p className="text-small text-text-secondary">
          No printer on this computer yet. Plug it in, switch it on and install its driver; it then shows here.
        </p>
      )}
      <div className="space-y-2" role="radiogroup" aria-label="Printer">
        {printers.map((p) => {
          const chosen = p.name === settings.usbName
          return (
            <button
              key={p.name}
              type="button"
              role="radio"
              aria-checked={chosen}
              onClick={() => pick(p)}
              className={cn(
                'flex w-full items-center gap-3 rounded-lg border p-3 text-left transition-colors',
                chosen ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface-muted',
              )}
            >
              <Printer className="size-5 shrink-0 text-text-secondary" aria-hidden />
              <span className="min-w-0 flex-1">
                <span className="block truncate text-caption font-bold text-foreground">{p.name}</span>
                <span className={cn('block text-small', p.problem ? 'text-danger' : paperOf(p) ? 'text-success' : 'text-text-secondary')}>
                  {p.problem ?? (paperOf(p) ? 'Ready' : 'May not be a receipt printer')}
                </span>
              </span>
              {chosen && <Check className="size-5 shrink-0 text-primary" aria-hidden />}
            </button>
          )
        })}
      </div>
    </motion.div>
  )
}
