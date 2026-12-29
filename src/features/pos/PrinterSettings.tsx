import { useCallback, useEffect, useState, type ReactNode } from 'react'
import { Bluetooth, BluetoothOff, Printer, RefreshCw, Ruler, Search, Usb, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { Order } from '@/features/owner/orderTypes'
import { usePayMessage } from '@/features/owner/payMessage'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import {
  bluetoothSupported,
  connectBluetoothPrinter,
  disconnectBluetoothPrinter,
  paperFromName,
  paperLabel,
  PAPERS,
  printWidthCheck,
  reconnectBluetoothPrinter,
  type PaperWidth,
  type PrinterSettings,
} from './printing'
import {
  quietReconnect,
  setPrinterSettings,
  useConnectedPrinter,
  usePrinterSettings,
} from './printerStore'
import { onWindows } from './listeePrint'
import { UsbPrinter } from './UsbPrinter'
import { usePrintOrder } from './usePrintOrder'

const TEST_ORDER: Order = {
  id: 'test',
  token: 'TEST',
  status: 'paid',
  serviceType: 'pickup',
  serviceLabel: 'Test print',
  paymentMethod: 'cod',
  paymentLabel: 'Cash',
  tableLabel: null,
  serviceAddress: null,
  subtotal: 100,
  coinsUsed: 0,
  coinDiscount: 0,
  deliveryFee: 0,
  total: 100,
  coinsEarned: 0,
  note: 'Printer works!',
  placedAt: null,
  confirmedAt: null,
  paidAt: null,
  completedAt: null,
  createdAt: null,
  items: [
    { name: 'Sample item', itemType: 'product', unitPrice: 100, quantity: 1, lineTotal: 100 },
  ],
}

/* ------------------------------------------------------------ the dialog -- */

/**
 * The receipt printer for this computer or phone: a USB printer with no
 * print window (Windows), browser print, or a Bluetooth printer (found by name, connected, remembered), paper width,
 * auto print, KOT and the bill's footer. `extra` adds more below (the POS
 * puts its UPI settings there).
 */
export function PrinterSettingsDialog({
  open,
  onClose,
  extra,
}: {
  open: boolean
  onClose: () => void
  extra?: ReactNode
}) {
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-h-[90vh] max-w-md overflow-y-auto"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogHeader>
          <DialogTitle>Printer settings</DialogTitle>
          <DialogDescription>Saved on this computer or phone only.</DialogDescription>
        </DialogHeader>
        <PrinterSettingsPanel extra={extra} />
        <DialogFooter>
          <Button onClick={onClose} leftIcon={<X className="size-4" />}>
            Done
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}

/* ------------------------------------------------------------- the panel -- */

/** The printer settings themselves: in the dialog and on the Printer page. */
export function PrinterSettingsPanel({ extra }: { extra?: ReactNode }) {
  const settings = usePrinterSettings()
  const live = useConnectedPrinter()
  const print = usePrintOrder()
  const shop = usePayMessage().data
  const shopKot = shop != null && (shop.kotDineIn != null || shop.kotPickup != null)
  const [busy, setBusy] = useState<'find' | 'again' | 'check' | null>(null)
  // The paper check is printed: waiting for what the shop sees on it.
  const [asking, setAsking] = useState(false)
  const supported = bluetoothSupported()
  const change = useCallback(
    (patch: Partial<PrinterSettings>) => setPrinterSettings({ ...settings, ...patch }),
    [settings],
  )
  // Straight printing from a USB port needs the Windows program.
  const usb = onWindows() || settings.mode === 'usb'
  const straight =
    (settings.mode === 'bluetooth' && supported && settings.btName) || (settings.mode === 'usb' && settings.usbName)

  async function find() {
    setBusy('find')
    try {
      const { name, id } = await connectBluetoothPrinter()
      // A new printer whose name tells its paper sets it; the shop can still change it.
      const paper = id === settings.btId ? null : paperFromName(name)
      change({ mode: 'bluetooth', btName: name, btId: id, ...(paper && { paper }) })
      setAsking(false)
      toast.success(paper ? `Connected to ${name}. Paper: ${paperLabel(paper)}` : `Connected to ${name}`)
    } catch (err) {
      // Closing the picker without a choice is not an error.
      if (!(err instanceof Error && err.name === 'NotFoundError')) {
        toast.error(err instanceof Error ? err.message : 'Could not connect the printer.')
      }
    } finally {
      setBusy(null)
    }
  }

  async function again() {
    setBusy('again')
    const ok = await reconnectBluetoothPrinter(settings.btId)
    setBusy(null)
    if (ok) toast.success(`Connected to ${settings.btName ?? 'the printer'}`)
    else toast.error('Printer not reachable. Turn it on and keep it near, or tap “Find printers”.')
  }

  async function check() {
    setBusy('check')
    try {
      await printWidthCheck(settings)
      setAsking(true)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print.')
    } finally {
      setBusy(null)
    }
  }

  function pickPaper(paper: PaperWidth) {
    change({ paper })
    setAsking(false)
  }

  function forget() {
    disconnectBluetoothPrinter()
    change({ btName: null, btId: null })
  }

  return (
    <div className="space-y-4">
      <div className={cn('grid gap-2', usb ? 'sm:grid-cols-3' : 'grid-cols-2')}>
        {(
          [
            ...(usb ? [['usb', 'USB printer', 'Best: prints straight away, no print window'] as const] : []),
            ['browser', 'Browser print', 'Opens the print window for every bill'],
            ['bluetooth', 'Bluetooth', 'Thermal printer, connected straight from Chrome'],
          ] as const
        ).map(([m, title, hint]) => (
          <button
            key={m}
            type="button"
            onClick={() => change({ mode: m })}
            className={cn(
              'rounded-xl border p-3 text-left transition-colors',
              settings.mode === m
                ? 'border-primary bg-primary-soft'
                : 'border-border hover:bg-surface-muted',
            )}
          >
            <span className="flex items-center gap-1.5 text-caption font-bold">
              {m === 'usb' ? (
                <Usb className="size-4 text-success" aria-hidden />
              ) : m === 'bluetooth' ? (
                <Bluetooth className="size-4 text-info" aria-hidden />
              ) : (
                <Printer className="size-4 text-text-secondary" aria-hidden />
              )}
              {title}
            </span>
            <span className="mt-0.5 block text-small text-text-secondary">{hint}</span>
          </button>
        ))}
      </div>

      {settings.mode === 'usb' && <UsbPrinter settings={settings} onChange={change} />}

      {settings.mode === 'bluetooth' &&
        (!supported ? (
          <p className="rounded-xl bg-warning-soft p-3 text-small text-foreground">
            This browser can’t reach Bluetooth. Open Listee in <b>Chrome</b> (computer or Android
            phone), or use Browser print. On iPhone use the Listee Business app.
          </p>
        ) : (
          <div className="space-y-3 rounded-xl border border-border p-3">
            <div className="flex items-center gap-3">
              <span
                className={cn(
                  'grid size-10 shrink-0 place-items-center rounded-full',
                  live ? 'bg-success-soft text-success' : 'bg-surface-muted text-text-muted',
                )}
              >
                {live ? (
                  <Bluetooth className="size-5" aria-hidden />
                ) : (
                  <BluetoothOff className="size-5" aria-hidden />
                )}
              </span>
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-bold text-foreground">
                  {live ?? settings.btName ?? 'No printer yet'}
                </p>
                <p
                  className={cn(
                    'flex items-center gap-1.5 text-small font-semibold',
                    live ? 'text-success' : 'text-text-muted',
                  )}
                >
                  <span
                    className={cn('size-2 rounded-full', live ? 'bg-success' : 'bg-text-muted')}
                    aria-hidden
                  />
                  {live
                    ? 'Connected'
                    : settings.btName
                      ? 'Not connected'
                      : 'Turn the printer on, then find it'}
                </p>
              </div>
            </div>
            <div className="flex flex-wrap gap-2">
              {settings.btId && !live && (
                <Button
                  size="sm"
                  leftIcon={<RefreshCw className="size-4" />}
                  isLoading={busy === 'again'}
                  disabled={busy !== null}
                  onClick={() => void again()}
                >
                  Connect
                </Button>
              )}
              <Button
                size="sm"
                variant={settings.btId && !live ? 'outline' : 'primary'}
                leftIcon={<Search className="size-4" />}
                isLoading={busy === 'find'}
                disabled={busy !== null}
                onClick={() => void find()}
              >
                {settings.btName ? 'Change printer' : 'Find printers'}
              </Button>
              {settings.btName && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="text-danger"
                  disabled={busy !== null}
                  onClick={forget}
                >
                  Forget
                </Button>
              )}
            </div>
            <p className="text-small text-text-secondary">
              “Find printers” / “Change printer” shows nearby Bluetooth devices by name — pick your
              printer and it connects. Next time it connects on its own. Printer not in the list?
              Some printers use old (classic) Bluetooth: pair it in the computer’s Bluetooth
              settings and use <b>Browser print</b>.
            </p>
          </div>
        ))}

      {settings.mode === 'browser' && (
        <p className="rounded-xl bg-surface-muted p-3 text-small text-text-secondary">
          Add the receipt printer to this computer once (Settings → Printers &amp; Bluetooth; Wi-Fi
          printers by their IP) and choose the same roll size there. In the print window pick it, set
          margins to “None”, and tick
          “Always use” so the next bills print faster.
          <span className="mt-1.5 block font-semibold text-foreground">
            No print window every time: make the receipt printer the computer’s default printer,
            then on the Chrome shortcut (right-click → Properties → Target) add{' '}
            <code className="rounded bg-surface px-1">--kiosk-printing</code> at the end and open
            Listee from that shortcut.
          </span>
        </p>
      )}

      <div className="space-y-1.5">
        <Label>Paper size</Label>
        <div className="flex gap-2">
          {PAPERS.map(({ mm, inch }) => (
            <button
              key={mm}
              type="button"
              aria-pressed={settings.paper === mm}
              onClick={() => pickPaper(mm)}
              className={cn(
                'flex-1 rounded-lg border py-2 text-caption font-bold',
                settings.paper === mm
                  ? 'border-primary bg-primary-soft text-primary'
                  : 'border-border',
              )}
            >
              {inch}
              <span className="block text-small font-medium text-text-secondary">{mm} mm</span>
            </button>
          ))}
        </div>
        <p className="text-small text-text-secondary">
          Measure across the roll: about 8 cm is 3 inch, about 6 cm is 2 inch. Each slip is only as
          long as what is on it.
        </p>
        {straight && (
          <div className="space-y-2">
            <Button
              size="sm"
              variant="outline"
              leftIcon={<Ruler className="size-4" />}
              isLoading={busy === 'check'}
              disabled={busy !== null}
              onClick={() => void check()}
            >
              Not sure? Print a paper check
            </Button>
            {asking && (
              <div className="space-y-2 rounded-xl bg-primary-soft p-3" role="status">
                <p className="text-caption font-semibold text-foreground">
                  On the slip, are START and END on the same line?
                </p>
                <div className="flex flex-wrap gap-2">
                  <Button size="sm" onClick={() => pickPaper(80)}>
                    Yes, 3 inch
                  </Button>
                  <Button size="sm" variant="outline" onClick={() => pickPaper(58)}>
                    No, 2 inch
                  </Button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      <label className="flex items-center justify-between gap-3">
        <span className="text-caption font-semibold">
          Print the bill every time an order is saved
        </span>
        <Switch checked={settings.autoPrint} onCheckedChange={(v) => change({ autoPrint: v })} />
      </label>
      {shopKot ? (
        // The shop chose KOT per order type: that wins over this device's switch.
        <Link
          to={ROUTES.owner.settingsOrders}
          className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-caption font-semibold text-text-secondary hover:text-primary"
        >
          <span>Kitchen ticket (KOT): set for dine-in and pickup in Order &amp; KOT</span>
          <span aria-hidden>→</span>
        </Link>
      ) : (
        <label className="flex items-center justify-between gap-3">
          <span className="text-caption font-semibold">Also print a kitchen ticket (KOT)</span>
          <Switch checked={settings.kot} onCheckedChange={(v) => change({ kot: v })} />
        </label>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="pr-footer">Message at the bottom of the bill</Label>
        <Input
          id="pr-footer"
          value={settings.footer}
          maxLength={80}
          onChange={(e) => change({ footer: e.target.value })}
        />
      </div>
      <Link
        to={ROUTES.owner.settingsBill}
        className="flex items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 py-2 text-caption font-semibold text-text-secondary hover:text-primary"
      >
        <span>Bill design: names, GST, address and logo</span>
        <span aria-hidden>→</span>
      </Link>
      {extra}
      <Button
        variant="outline"
        className="w-full"
        leftIcon={<Printer className="size-4" />}
        onClick={() => void print({ ...TEST_ORDER, placedAt: new Date().toISOString() }, 'both')}
      >
        Test print
      </Button>
    </div>
  )
}

/* ------------------------------------------------------------ the button -- */

/**
 * "Printer" with what is set up — the Bluetooth printer's name and a green
 * dot while it is connected — that opens the printer settings.
 */
export function PrinterButton({ className, extra }: { className?: string; extra?: ReactNode }) {
  const [open, setOpen] = useState(false)
  const settings = usePrinterSettings()
  const live = useConnectedPrinter()
  useEffect(quietReconnect, [])

  const bt = settings.mode === 'bluetooth'
  const label = bt
    ? (live ?? settings.btName ?? 'Connect printer')
    : settings.mode === 'usb'
      ? (settings.usbName ?? 'Pick printer')
      : 'Printer'
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className={cn('max-w-[14rem]', className)}
        leftIcon={
          bt ? (
            <Bluetooth className={cn('size-4', live ? 'text-success' : 'text-text-muted')} />
          ) : (
            <Printer className="size-4" />
          )
        }
        onClick={() => setOpen(true)}
        title="Printer settings"
      >
        <span className="truncate">{label}</span>
        {bt && (
          <span
            className={cn('ml-1.5 size-2 shrink-0 rounded-full', live ? 'bg-success' : 'bg-danger')}
            aria-label={live ? 'Connected' : 'Not connected'}
          />
        )}
      </Button>
      <PrinterSettingsDialog open={open} onClose={() => setOpen(false)} extra={extra} />
    </>
  )
}
