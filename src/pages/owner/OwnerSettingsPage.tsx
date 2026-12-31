import { useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import {
  Armchair,
  Bell,
  BellRing,
  Bike,
  ChefHat,
  ChevronRight,
  Clock,
  Eye,
  Globe,
  Link2,
  MessageCircle,
  PauseCircle,
  Printer,
  QrCode,
  ReceiptText,
  Settings2,
  ShoppingBag,
  Store,
  UtensilsCrossed,
  Volume2,
} from 'lucide-react'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { Card } from '@/components/ui/card'
import { DeleteAccountCard } from '@/features/auth/components/DeleteAccountCard'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Switch } from '@/components/ui/switch'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import type { OwnerBusiness } from '@/features/owner/types'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAppConfig } from '@/hooks/useAppConfig'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import { PushToggle } from '@/features/notifications/components/PushToggle'
import { setOrderSound, useOrderSound } from '@/features/owner/orderSound'
import { beep } from '@/utils/beep'
import {
  formatClosedUntil,
  takingOrdersText,
  useSwitchOrders,
  useCloseShop,
  usePauseOrders,
  useReopenShop,
} from '@/features/owner/availability'
import {
  useServiceSettings,
  useUpdateServiceSettings,
} from '@/features/owner/hooks/useServiceSettings'
import { SERVICE_META, SERVICE_TYPES } from '@/features/orders/serviceTypes'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'
import { usePlanAccess } from '@/features/owner/hooks/usePlanAccess'
import { isOwnerModuleEnabled, type OwnerModuleId } from '@/features/owner/ownerNav'
import {
  kotWanted,
  usePayMessage,
  useSavePayMessage,
  type PayMessageMode,
} from '@/features/owner/payMessage'
import { SettingsHeader } from '@/features/owner/components/SettingsHeader'
import { SettingsRow } from '@/features/owner/components/SettingsRow'
import { PayWays, RepeatOrderSetting } from '@/features/owner/components/PayWays'
import { ShopPreviewDialog } from '@/features/owner/components/ShopPreviewDialog'
import type { PreviewKind } from '@/features/store/shopPreview'
import { useConnectedPrinter, usePrinterSettings } from '@/features/pos/printerStore'
import { paperLabel } from '@/features/pos/printing'
import { OwnerSearchBox, OwnerSearchResults } from '@/features/owner/components/OwnerSearch'
import { UpiSettings } from '@/features/pos/UpiSettings'
import { usePosBilling } from '@/features/pos/upi'

/* ---------------------------------------------------------- settings home -- */

interface Box {
  to: string
  icon: ReactNode
  title: string
  /** What is on now, in one line, so most visits need no tap. */
  summary: string
  module?: OwnerModuleId
  tone?: 'warning' | 'danger'
  /** First and full width: what most shops come here for. */
  main?: boolean
}

const INSIDE_SUMMARY: Record<string, string> = {
  [ROUTES.owner.staff]: 'Who works here and what each may do',
  [ROUTES.owner.subscription]: 'Your plan, invoices and changes',
}

/**
 * Settings home: one box per group with what is on right now. A box opens its
 * own page (with ‹ Settings to come back), so the vendor sees only a few
 * boxes here and the switches stay one tap away.
 */
export function OwnerSettingsPage() {
  usePageTitle('Settings')
  const [query, setQuery] = useState('')
  const { data: business, isLoading, isError, refetch } = useOwnerBusiness()
  const { data: config } = useAppConfig()
  const pay = usePayMessage()
  const billing = usePosBilling()
  const service = useServiceSettings()
  const printer = usePrinterSettings()
  const live = useConnectedPrinter()
  const sound = useOrderSound()
  const { inside } = useOwnerMenu()

  if (isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading settings" />
      </div>
    )
  }
  if (isError || !business) return <ErrorState onRetry={() => void refetch()} />

  const onOff = (v: boolean) => (v ? 'on' : 'off')
  const kotDine = kotWanted(pay.data, 'dine_in', printer.kot)
  const kotPick = kotWanted(pay.data, 'pickup', printer.kot)
  const orderSummary = pay.data
    ? [
        `KOT: Dine-in ${onOff(kotDine)} · Pickup ${onOff(kotPick)}`,
        `Bill print ${onOff(pay.data.billPrint)}`,
        `UPI QR ${onOff(Boolean(billing.data?.upiQrOnBill))}`,
      ].join(' · ')
    : 'KOT, final bill print and UPI QR on bills'
  const printerSummary =
    printer.mode === 'bluetooth'
      ? live
        ? `Bluetooth · ${live} · connected`
        : printer.btName
          ? `Bluetooth · ${printer.btName} · not connected`
          : 'Bluetooth · no printer yet'
      : printer.mode === 'usb'
        ? printer.usbName
          ? `${printer.usbName} · no print window`
          : 'USB · no printer yet'
      : `Browser print · ${paperLabel(printer.paper)}`
  const closedUntil = business.closedUntil ?? null
  const shopSummary = closedUntil
    ? `Closed until ${formatClosedUntil(closedUntil)}`
    : takingOrdersText(business)
  const modes = service.data?.modes.map((m) => SERVICE_META[m]?.label ?? m).join(', ')

  const boxes: Box[] = [
    {
      to: ROUTES.owner.settingsBill,
      icon: <ReceiptText className="size-5" />,
      title: 'Bill design',
      summary: 'Shop name, franchise, GST, address and logo: put each where you want on the printed bill',
      module: 'orders',
      main: true,
    },
    { to: ROUTES.owner.settingsOrders, icon: <ChefHat className="size-5" />, title: 'Order & KOT', summary: orderSummary, module: 'orders' },
    { to: ROUTES.owner.printer, icon: <Printer className="size-5" />, title: 'Printer', summary: `${printerSummary} · this device`, module: 'orders' },
    {
      to: ROUTES.owner.tables,
      icon: <Armchair className="size-5" />,
      title: 'Tables & service',
      summary: modes ? `${modes} · tables, timer, online payment` : 'Dine-in, pickup, delivery, tables, timer',
      module: 'tables',
    },
    {
      to: ROUTES.owner.settingsShop,
      icon: <Store className="size-5" />,
      title: 'Shop open / closed',
      summary: shopSummary,
      tone: closedUntil ? 'danger' : business.ordersPaused && business.tableOrdersPaused ? 'warning' : undefined,
    },
    { to: ROUTES.owner.settingsAlerts, icon: <Bell className="size-5" />, title: 'Notifications', summary: `Order alerts · sound ${onOff(sound)}` },
    // The rest of what the admin keeps inside Settings (staff, plan).
    ...(inside[ROUTES.owner.settings] ?? []).map(({ to, icon: Icon, label, module }) => ({
      to,
      icon: <Icon className="size-5" />,
      title: label,
      summary: INSIDE_SUMMARY[to] ?? '',
      module,
    })),
  ]
  const shown = boxes.filter((b) => !b.module || !config || isOwnerModuleEnabled(config.ownerModules, b.module))

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <header>
        <h1 className="text-title font-bold text-foreground">Settings</h1>
        <p className="text-caption text-text-secondary">Tap a box to change it.</p>
      </header>

      <OwnerSearchBox query={query} onQuery={setQuery} />
      {query.trim() && <OwnerSearchResults query={query} />}

      <Stagger className="grid gap-3 sm:grid-cols-2">
        {shown.map((b) => (
          <StaggerItem key={b.to} className={cn(b.main && 'sm:col-span-2')}>
            <Link
              to={b.to}
              className={cn(
                'group flex h-full items-center gap-3 rounded-2xl border bg-surface p-4 shadow-soft transition hover:-translate-y-0.5 hover:border-primary/50 hover:shadow-md',
                b.tone === 'danger' ? 'border-destructive/40' : b.tone === 'warning' ? 'border-warning/50' : b.main ? 'border-primary/40 bg-primary-soft' : 'border-border',
              )}
            >
              <span
                className={cn(
                  'grid size-11 shrink-0 place-items-center rounded-xl',
                  b.tone === 'danger'
                    ? 'bg-danger text-danger-foreground'
                    : b.tone === 'warning'
                      ? 'bg-warning text-warning-foreground'
                      : b.main
                        ? 'bg-primary text-primary-foreground'
                        : 'bg-primary-soft text-primary',
                )}
              >
                {b.icon}
              </span>
              <span className="min-w-0 flex-1">
                <span className="block font-bold text-foreground">{b.title}</span>
                <span className="block text-small text-text-secondary">{b.summary}</span>
              </span>
              <ChevronRight className="size-5 shrink-0 text-text-muted transition group-hover:translate-x-0.5 group-hover:text-primary" aria-hidden />
            </Link>
          </StaggerItem>
        ))}
      </Stagger>

      <Section title="More">
        <LinkRow to={ROUTES.owner.personalLink} icon={<Link2 className="size-5" />} title="Personal link" />
        <LinkRow to={ROUTES.owner.profile} icon={<Clock className="size-5" />} title="Shop hours & details" />
      </Section>

      <DeleteAccountCard owner />
    </div>
  )
}

/* ------------------------------------------------------------ order & KOT -- */

/**
 * Order & KOT: which bills send a kitchen ticket (dine-in, pickup), whether
 * the final bill prints, the UPI QR on unpaid bills, and the WhatsApp bill.
 * Saved for the shop, so every phone and computer works the same way.
 */
export function OrderKotSettingsPage() {
  usePageTitle('Order & KOT')
  const { data, isLoading, isError, refetch } = usePayMessage()
  const save = useSavePayMessage()
  const device = usePrinterSettings()
  const billing = usePosBilling()
  const { data: business } = useOwnerBusiness()

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <SettingsHeader
        title="Order & KOT"
        hint="Customer orders, kitchen ticket, final bill print and the UPI QR — the same on every device of your shop."
        icon={<Settings2 className="size-5" />}
      />

      {business && <CustomerOrdersSection business={business} />}

      {isLoading ? (
        <div className="flex min-h-[30dvh] items-center justify-center">
          <Spinner size={28} label="Loading" />
        </div>
      ) : isError || !data ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : (
        <>
          <Section id="kot" title="Kitchen ticket (KOT)">
            <SettingsRow
              icon={<UtensilsCrossed className="size-5" />}
              title="Dine-in"
              hint="Print a KOT when a table's order goes to the kitchen, and for food added or cancelled later."
            >
              <Switch
                checked={kotWanted(data, 'dine_in', device.kot)}
                disabled={save.isPending}
                onCheckedChange={(v) => save.mutate({ kotDineIn: v })}
                aria-label="Print KOT for dine-in"
              />
            </SettingsRow>
            <SettingsRow
              icon={<ShoppingBag className="size-5" />}
              title="Pickup, takeaway & delivery"
              hint="Print a KOT with the bill of a pickup, takeaway or delivery order."
            >
              <Switch
                checked={kotWanted(data, 'pickup', device.kot)}
                disabled={save.isPending}
                onCheckedChange={(v) => save.mutate({ kotPickup: v })}
                aria-label="Print KOT for pickup, takeaway and delivery"
              />
            </SettingsRow>
            <SettingsRow
              icon={<BellRing className="size-5" />}
              title="KOT as soon as an order is accepted"
              hint="Off: an app or table-QR order's KOT prints when someone taps KOT on its card, so nothing prints by surprise."
            >
              <Switch
                checked={Boolean(data?.kotOnAccept)}
                disabled={save.isPending}
                onCheckedChange={(v) => save.mutate({ kotOnAccept: v })}
                aria-label="Print the KOT when an order is accepted"
              />
            </SettingsRow>
          </Section>

          {business && (
            <Section id="pay-ways" title="How customers pay you">
              <PayWays business={business} />
            </Section>
          )}
          <Section id="same-bill" title="When a customer orders again">
            <RepeatOrderSetting />
          </Section>

          <Section id="final-bill" title="Final bill">
            <PayMessageRow />
            <LinkRow to={ROUTES.owner.settingsBill} icon={<ReceiptText className="size-5" />} title="Bill design: names, GST, address and logo" />
          </Section>

          <section className="space-y-2">
            <h2 className="flex items-center gap-1.5 px-1 text-caption font-semibold uppercase tracking-wide text-text-muted">
              <QrCode className="size-4" aria-hidden /> UPI QR on the bill
            </h2>
            <Card padding="md" elevation="soft">
              {billing.isLoading ? (
                <Spinner size={24} label="Loading UPI settings" />
              ) : (
                <UpiSettings billing={billing.data ?? null} shopName={business?.name ?? 'your shop'} />
              )}
            </Card>
          </section>

          <Section title="Printer">
            <LinkRow to={ROUTES.owner.printer} icon={<Printer className="size-5" />} title="Printer, paper size and print on its own" />
          </Section>
        </>
      )}
    </div>
  )
}

/**
 * Where customers can order and pay by themselves: from the QR on their table,
 * or from the online menu without scanning one. Both
 * are the owner's own switches and work at once. With either order switch
 * off, that menu still shows, without the Add button; the preview shows both.
 */
function CustomerOrdersSection({ business }: { business: OwnerBusiness }) {
  const change = useSwitchOrders()
  const service = useServiceSettings()
  const [preview, setPreview] = useState<PreviewKind | null>(null)
  const tableOn = !business.tableOrdersPaused
  const onlineOn = !business.ordersPaused
  const noDineIn = tableOn && service.data && !service.data.modes.includes('dine_in')

  function flip(next: { online?: boolean; table?: boolean }, done: string) {
    change.mutate(next, { onSuccess: () => toast.success(done), onError: (e) => toast.error(e.message) })
  }

  return (
    <Section id="customer-orders" title="Customer orders">
      <SettingsRow
        icon={<QrCode className="size-5" />}
        title="Table QR orders"
        hint={
          tableOn
            ? 'On: a customer who scans the QR on a table can add food and order.'
            : 'Off: scanning a table QR shows only the menu, without the Add button.'
        }
        action={<PreviewButton label="See the table QR menu" onClick={() => setPreview('table')} />}
      >
        <Switch
          checked={tableOn}
          disabled={change.isPending}
          onCheckedChange={(v) => flip({ table: v }, v ? 'Table QR orders are on' : 'Table QR orders are off')}
          aria-label="Table QR orders"
        />
      </SettingsRow>
      <SettingsRow
        icon={<Globe className="size-5" />}
        title="Online menu orders"
        hint={
          onlineOn
            ? 'On: customers can order from your menu on Listee without scanning a table QR.'
            : 'Off: without a table QR, your menu on Listee is only for viewing.'
        }
        action={<PreviewButton label="See the online menu" onClick={() => setPreview('online')} />}
      >
        <Switch
          checked={onlineOn}
          disabled={change.isPending}
          onCheckedChange={(v) => flip({ online: v }, v ? 'Online orders are on' : 'Online orders are off')}
          aria-label="Online menu orders"
        />
      </SettingsRow>
      {(tableOn || onlineOn) && business.closedUntil && (
        <p className="bg-warning-soft px-4 py-3 text-small font-medium text-foreground">
          Your shop is closed until {formatClosedUntil(business.closedUntil)}. Orders start after that.{' '}
          <Link to={ROUTES.owner.settingsShop} className="font-semibold text-primary underline">
            Open the shop now
          </Link>
        </p>
      )}
      {(tableOn || onlineOn) && business.orderingInPlan === false && (
        <p className="bg-warning-soft px-4 py-3 text-small font-medium text-foreground">
          Your plan does not include customer orders, so these can&apos;t take any.{' '}
          <Link to={ROUTES.owner.subscription} className="font-semibold text-primary underline">
            See plans
          </Link>
        </p>
      )}
      {noDineIn && (
        <p className="bg-warning-soft px-4 py-3 text-small font-medium text-foreground">
          Dine-in is off, so table QR orders can&apos;t come in.{' '}
          <Link to={ROUTES.owner.tables} className="font-semibold text-primary underline">
            Turn on Dine-in
          </Link>
        </p>
      )}
      {preview && (
        <ShopPreviewDialog
          slug={business.slug}
          kind={preview}
          on={preview === 'table' ? tableOn : onlineOn}
          onClose={() => setPreview(null)}
        />
      )}
    </Section>
  )
}

function PreviewButton({ label, onClick }: { label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="-ml-1 mt-1 inline-flex h-9 items-center gap-1.5 rounded-lg px-1 text-caption font-bold text-primary hover:underline"
    >
      <Eye className="size-4" aria-hidden /> {label}
    </button>
  )
}

/* ---------------------------------------------------------- notifications -- */

export function NotificationSettingsPage() {
  usePageTitle('Notifications')
  const sound = useOrderSound()
  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <SettingsHeader title="Notifications" hint="New order alerts and the order sound." icon={<Bell className="size-5" />} />
      <Section title="Notifications">
        <PushToggle
          className="px-4 py-3.5"
          title="Order notifications"
          hint="Get a notification on this phone for every new order, even when the app is closed."
        />
        <TestAlertRow />
        <div id="sound">
        <SettingsRow icon={<Volume2 className="size-5" />} title="New order sound" hint="Ring while the app is open. Applies to this device.">
          <Switch
            checked={sound}
            onCheckedChange={(v) => {
              setOrderSound(v)
              if (v) beep()
            }}
            aria-label="New order sound"
          />
        </SettingsRow>
        </div>
      </Section>
    </div>
  )
}

/* ------------------------------------------------------- shop open/closed -- */

export function ShopAvailabilityPage() {
  usePageTitle('Shop open / closed')
  const { data: business, isLoading, isError, refetch } = useOwnerBusiness()
  const pause = usePauseOrders()
  const reopen = useReopenShop()
  const [closing, setClosing] = useState(false)

  if (isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading settings" />
      </div>
    )
  }
  if (isError || !business) return <ErrorState onRetry={() => void refetch()} />
  const closedUntil = business.closedUntil ?? null

  return (
    <div className="mx-auto max-w-2xl space-y-5">
      <SettingsHeader title="Shop open / closed" hint="Close for a holiday, pause orders, or switch delivery." icon={<Store className="size-5" />} />
      <Section id="shop-open" title="Shop availability">
        <SettingsRow
          icon={<Store className="size-5" />}
          title="Shop closed"
          tone={closedUntil ? 'danger' : undefined}
          hint={
            closedUntil
              ? `Closed until ${formatClosedUntil(closedUntil)}${business.closedNote ? ` · ${business.closedNote}` : ''}. Opens again by itself.`
              : 'Going on leave or a holiday? Close the shop for a while — customers see until when.'
          }
        >
          <Switch
            checked={Boolean(closedUntil)}
            onCheckedChange={(v) => {
              if (v) setClosing(true)
              else
                reopen.mutate(undefined, {
                  onSuccess: () => toast.success('Shop is open again'),
                  onError: (e) => toast.error(e.message),
                })
            }}
            disabled={reopen.isPending}
            aria-label="Shop closed"
          />
        </SettingsRow>
        <SettingsRow
          icon={<PauseCircle className="size-5" />}
          title="Show menu only (pause orders)"
          tone={business.ordersPaused && business.tableOrdersPaused ? 'warning' : undefined}
          hint={
            business.ordersPaused && business.tableOrdersPaused
              ? 'Customers see your menu as a catalogue and “We are not taking orders right now”. Switch off when you are ready.'
              : 'Too busy right now? Keep showing your menu but stop all new orders, online and table QR. To stop only one, use Order & KOT.'
          }
        >
          <Switch
            checked={Boolean(business.ordersPaused && business.tableOrdersPaused)}
            onCheckedChange={(v) =>
              pause.mutate(v, {
                onSuccess: () => toast.success(v ? 'New orders paused' : 'Taking orders again'),
                onError: (e) => toast.error(e.message),
              })
            }
            disabled={pause.isPending}
            aria-label="Show menu only (pause orders)"
          />
        </SettingsRow>
        <div id="delivery">
          <DeliveryRow />
        </div>
      </Section>
      <CloseShopDialog open={closing} onClose={() => setClosing(false)} />
    </div>
  )
}


const DURATIONS: { label: string; hours: number; pick?: number[]; unit?: string }[] = [
  { label: 'Few hours', hours: 2, pick: [1, 2, 3, 4, 6], unit: 'hours' },
  { label: '1 day', hours: 24 },
  { label: '3 to 5 days', hours: 72, pick: [3, 4, 5], unit: 'days' },
  { label: '1 week', hours: 168 },
  { label: '1 month', hours: 720 },
]

function CloseShopDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  const close = useCloseShop()
  const [choice, setChoice] = useState(1)
  const [hours, setHours] = useState(24)
  const [note, setNote] = useState('')

  const option = DURATIONS[choice]
  const until = new Date(Date.now() + hours * 3_600_000).toISOString()

  function pickOption(i: number) {
    setChoice(i)
    setHours(DURATIONS[i].hours)
  }

  function submit() {
    close.mutate(
      { hours, note: note.trim() || undefined },
      {
        onSuccess: (b) => {
          toast.success(`Shop closed until ${formatClosedUntil(b.closedUntil ?? until)}`)
          setNote('')
          onClose()
        },
        onError: (e) => toast.error(e.message),
      },
    )
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Close shop for how long?</DialogTitle>
          <DialogDescription>
            Customers see that you are closed and until when. No orders come in meanwhile.
          </DialogDescription>
        </DialogHeader>

        <div className="space-y-4">
          <div
            className="grid grid-cols-2 gap-2 sm:grid-cols-3"
            role="radiogroup"
            aria-label="Duration"
          >
            {DURATIONS.map((d, i) => (
              <button
                key={d.label}
                type="button"
                role="radio"
                aria-checked={choice === i}
                onClick={() => pickOption(i)}
                className={cn(
                  'rounded-xl border px-3 py-2.5 text-caption font-semibold transition-colors',
                  choice === i
                    ? 'border-primary bg-primary-soft text-primary'
                    : 'border-border text-foreground hover:border-border-strong',
                )}
              >
                {d.label}
              </button>
            ))}
          </div>

          {option.pick && (
            <div
              className="flex flex-wrap gap-2"
              role="radiogroup"
              aria-label={`How many ${option.unit}`}
            >
              {option.pick.map((n) => {
                const h = option.unit === 'days' ? n * 24 : n
                return (
                  <button
                    key={n}
                    type="button"
                    role="radio"
                    aria-checked={hours === h}
                    onClick={() => setHours(h)}
                    className={cn(
                      'rounded-full border px-3.5 py-1.5 text-small font-semibold',
                      hours === h
                        ? 'border-primary bg-primary text-primary-foreground'
                        : 'border-border text-text-secondary',
                    )}
                  >
                    {n} {option.unit === 'days' ? 'days' : n === 1 ? 'hour' : 'hours'}
                  </button>
                )
              })}
            </div>
          )}

          <Input
            value={note}
            onChange={(e) => setNote(e.target.value)}
            maxLength={120}
            placeholder="Reason for customers (optional) — e.g. Diwali holiday"
          />

          <p className="rounded-lg bg-surface-muted px-3 py-2 text-small text-text-secondary">
            Closed until <b className="text-foreground">{formatClosedUntil(until)}</b>, then opens
            by itself.
          </p>

          <div className="flex gap-2">
            <Button variant="ghost" size="md" onClick={onClose} disabled={close.isPending}>
              Cancel
            </Button>
            <Button
              variant="danger"
              size="md"
              fullWidth
              isLoading={close.isPending}
              onClick={submit}
            >
              Close shop
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function Section({ id, title, children }: { id?: string; title: string; children: ReactNode }) {
  return (
    <section id={id} className="space-y-2">
      <h2 className="px-1 text-caption font-semibold uppercase tracking-wide text-text-muted">
        {title}
      </h2>
      <Card padding="none" elevation="soft" className="divide-y divide-border overflow-hidden">
        {children}
      </Card>
    </section>
  )
}

const PAY_MODES: { value: PayMessageMode; label: string; hint: string }[] = [
  { value: 'off', label: 'Off', hint: 'Bills do not go on WhatsApp.' },
  {
    value: 'button',
    label: 'When I tap',
    hint: 'A “WhatsApp bill” button on orders and in POS. You send it when you want.',
  },
  {
    value: 'auto',
    label: 'By itself',
    hint: 'Sent at the final bill: when a counter bill is saved, when a table asks for its bill, and when an order is paid.',
  },
]

/**
 * The final bill: print it, and send it on WhatsApp — a payment request with
 * Pay now (needs the shop's UPI ID) while money is due, the paid bill after.
 * WhatsApp messages come out of the shop's WhatsApp balance.
 */
function PayMessageRow() {
  const { data } = usePayMessage()
  const save = useSavePayMessage()
  if (!data) return null
  const current = PAY_MODES.find((m) => m.value === data.mode) ?? PAY_MODES[0]
  const low = data.shopPays && data.mode !== 'off' && (data.balance ?? 0) < (data.price ?? 0)

  return (
    <div className="space-y-3 px-4 py-3.5">
      <div className="flex items-start gap-3">
        <span className="mt-0.5 text-foreground">
          <ReceiptText className="size-5" aria-hidden />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-body font-semibold text-foreground">Final bill</p>
          <p className="text-caption text-text-secondary">
            What happens when you tap “Final bill”, save a paid counter bill, or collect the money.
          </p>
        </div>
      </div>

      <label className="flex items-center justify-between gap-3 rounded-xl border border-border px-3 py-2.5">
        <span className="flex items-center gap-2 text-caption font-semibold text-foreground">
          <Printer className="size-4 text-text-secondary" aria-hidden /> Print the bill
        </span>
        <Switch
          checked={data.billPrint}
          disabled={save.isPending}
          onCheckedChange={(v) => save.mutate({ billPrint: v })}
          aria-label="Print the bill at the final bill"
        />
      </label>

      <div className="space-y-2 rounded-xl border border-border px-3 py-2.5">
        <p className="flex items-center gap-2 text-caption font-semibold text-foreground">
          <MessageCircle className="size-4 text-success" aria-hidden /> Send the bill on WhatsApp
        </p>
        <div
          role="radiogroup"
          aria-label="Send the bill on WhatsApp"
          className="grid grid-cols-3 gap-2"
        >
          {PAY_MODES.map((m) => (
            <button
              key={m.value}
              type="button"
              role="radio"
              aria-checked={data.mode === m.value}
              disabled={save.isPending}
              onClick={() => data.mode !== m.value && save.mutate({ mode: m.value })}
              className={cn(
                'h-10 rounded-xl border text-caption font-bold transition-colors disabled:opacity-50',
                data.mode === m.value
                  ? 'border-primary bg-primary text-primary-foreground'
                  : 'border-border bg-surface hover:bg-surface-muted',
              )}
            >
              {m.label}
            </button>
          ))}
        </div>
        <p className="text-small text-text-secondary">
          {current.hint}
          {data.mode !== 'off' &&
            ' Unpaid: Pay now button (UPI). Paid: the bill with a View bill button.'}
        </p>
        {data.mode !== 'off' && data.shopPays && (
          <Link
            to={ROUTES.owner.whatsapp}
            className={cn(
              'flex items-center justify-between gap-2 rounded-lg px-3 py-2 text-caption font-semibold',
              low ? 'bg-destructive-soft text-destructive' : 'bg-success-soft text-success',
            )}
          >
            <span>
              WhatsApp balance ₹{data.balance ?? 0} · ₹{data.price ?? 0} a bill
              {low && ' — recharge to send'}
            </span>
            <span className="underline-offset-2 hover:underline">
              {low ? 'Recharge' : 'Balance & test'} →
            </span>
          </Link>
        )}
        {data.mode !== 'off' && !data.upiReady && (
          <p className="rounded-lg bg-warning-soft px-3 py-2 text-caption text-warning">
            Pay now needs your UPI ID (POS → Settings → UPI). Until then only paid bills go on
            WhatsApp.
          </p>
        )}
        {data.mode !== 'off' && !data.ready && (
          <p className="rounded-lg bg-surface-muted px-3 py-2 text-caption text-text-secondary">
            Listee is getting the WhatsApp bill approved. It starts working by itself once it is
            ready.
          </p>
        )}
      </div>

      {data.orderWhatsApp?.available && (
        <div className="space-y-2 rounded-xl border border-border px-3 py-2.5">
          <p className="flex items-center gap-2 text-caption font-semibold text-foreground">
            <MessageCircle className="size-4 text-success" aria-hidden /> Orders on WhatsApp
          </p>
          <label className="flex items-center justify-between gap-3">
            <span className="text-caption">
              <span className="block font-semibold text-foreground">New order alert to me</span>
              <span className="text-text-secondary">
                Orders from the app or website, and every cake order step, with a View order button.
              </span>
            </span>
            <Switch
              checked={data.orderWhatsApp.alerts}
              disabled={save.isPending}
              onCheckedChange={(v) => save.mutate({ orderAlerts: v })}
              aria-label="New order alert to me on WhatsApp"
            />
          </label>
          <label className="flex items-center justify-between gap-3">
            <span className="text-caption">
              <span className="block font-semibold text-foreground">
                Cake order updates to the customer
              </span>
              <span className="text-text-secondary">
                Price, advance, ready, cancelled — each step, with a View details button.
              </span>
            </span>
            <Switch
              checked={data.orderWhatsApp.customerUpdates}
              disabled={save.isPending}
              onCheckedChange={(v) => save.mutate({ customerUpdates: v })}
              aria-label="Cake order updates to the customer on WhatsApp"
            />
          </label>
          <p className="text-small text-text-secondary">
            Each message is ₹{data.price ?? 0} from your WhatsApp balance (now ₹{data.balance ?? 0}
            ). With no balance, only the app notification goes.
            {(!data.orderWhatsApp.alertsReady || !data.orderWhatsApp.customerReady) &&
              ' Listee is getting these messages approved — they start by themselves once ready.'}
          </p>
        </div>
      )}
    </div>
  )
}

/** Home delivery on/off in one tap (the charge and other modes live in Tables & service). */
function DeliveryRow() {
  const { data } = useServiceSettings()
  const update = useUpdateServiceSettings()
  const { isLocked } = usePlanAccess()
  if (!data) return null

  const on = data.modes.includes('delivery')
  // Not in the plan: customers do not see delivery whatever this says.
  const locked = isLocked('delivery')

  function toggle(next: boolean) {
    if (!data) return
    // Pickup is the always-on floor (as in Tables & service), so turning delivery
    // off never leaves the shop with no way to order.
    const modes = SERVICE_TYPES.filter(
      (m) => m === 'pickup' || (m === 'delivery' ? next : data.modes.includes(m)),
    )
    const defaultMode = modes.includes(data.defaultMode) ? data.defaultMode : 'pickup'
    update.mutate(
      { modes, defaultMode, deliveryFee: data.deliveryFee },
      {
        onSuccess: () => toast.success(next ? 'Home delivery is on' : 'Home delivery is off'),
        onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not update delivery.'),
      },
    )
  }

  return (
    <SettingsRow
      icon={<Bike className="size-5" />}
      title="Delivery available"
      hint={
        locked
          ? 'Home delivery is not in your plan — upgrade in Plan & billing to offer it.'
          : on
            ? `Customers can order home delivery${data.deliveryFee ? ` (₹${data.deliveryFee} charge)` : ' (free)'}.`
            : 'Off — customers order at the shop only. Set the delivery charge in Tables & service.'
      }
    >
      <Switch
        checked={on && !locked}
        onCheckedChange={toggle}
        disabled={update.isPending || locked}
        aria-label="Delivery available"
      />
    </SettingsRow>
  )
}

/** Ring this phone with a sample order alert. The server says so if no phone has alerts on. */
function TestAlertRow() {
  const [sending, setSending] = useState(false)

  async function send() {
    setSending(true)
    try {
      await apiClient.post('business/order-alerts/test')
      toast.success('Test alert sent', 'It should pop up on this phone in a few seconds.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : 'Could not send a test alert.')
    } finally {
      setSending(false)
    }
  }

  return (
    <SettingsRow
      icon={<BellRing className="size-5" />}
      title="Test order alert"
      hint="Check that a new order rings this phone."
    >
      <Button size="sm" variant="outline" isLoading={sending} onClick={() => void send()}>
        Send test
      </Button>
    </SettingsRow>
  )
}

function LinkRow({ to, icon, title }: { to: string; icon: ReactNode; title: string }) {
  return (
    <Link
      to={to}
      className="flex items-center gap-3 px-4 py-3.5 transition-colors hover:bg-surface-muted"
    >
      <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-surface-muted text-text-secondary">
        {icon}
      </span>
      <p className="flex-1 font-semibold text-foreground">{title}</p>
      <ChevronRight className="size-4 text-text-muted" aria-hidden />
    </Link>
  )
}
