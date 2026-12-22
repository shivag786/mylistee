import { useEffect, useMemo, useState } from 'react'
import { Plus, Pencil, Trash2, QrCode as QrIcon, Download, Link2, Bike, Info, Armchair, Truck, Timer, BellRing, CalendarClock, Eye } from 'lucide-react'
import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { Input } from '@/components/ui/input'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import {
  useServiceSettings,
  useUpdateServiceSettings,
  useTables,
  useCreateTable,
  useUpdateTable,
  useDeleteTable,
} from '@/features/owner/hooks/useServiceSettings'
import {
  PREP_MAX,
  PREP_MIN,
  type OwnerTable,
  type PaymentMode,
  type ServiceSettings,
  type ShopLayout,
} from '@/features/owner/services/serviceSettingsService'
import { SERVICE_TYPES, SERVICE_META, type ServiceType } from '@/features/orders/serviceTypes'
import { generateQrDataUrl, downloadDataUrl } from '@/utils/qr'
import { usePageTitle } from '@/hooks/usePageTitle'
import { useAppConfig } from '@/hooks/useAppConfig'
import { Label } from '@/components/ui/label'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { UpsellSetupCard } from '@/features/owner/components/UpsellSetupCard'
import { SettingsHeader } from '@/features/owner/components/SettingsHeader'

export function TablesPage() {
  usePageTitle('Tables & service')
  const settings = useServiceSettings()
  const tables = useTables()

  if (settings.isLoading || tables.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading service settings" />
      </div>
    )
  }
  if (settings.isError || !settings.data) {
    return <ErrorState onRetry={() => void settings.refetch()} />
  }

  return (
    <div className="space-y-6">
      <SettingsHeader
        title="Tables & service"
        hint="How customers order from you before they reach the shop, how long food takes, and how they pay."
        icon={<Armchair className="size-5" aria-hidden />}
      />

      <ShopTypeCard data={settings.data} />

      <ServiceModesCard />

      <TimerCard data={settings.data} />

      <PaymentSettingsCard />

      <UpsellSetupCard step={5} />

      {settings.data.layout === 'counter' ? (
        <CounterQrNote />
      ) : (
        <TablesSection dineInEnabled={settings.data.modes.includes('dine_in')} tables={tables.data ?? []} />
      )}
    </div>
  )
}

/* -------------------------------------------------------------- shop type -- */

/** The saved modes and payment, so a card that changes one thing keeps the rest. */
function keep(data: ServiceSettings) {
  return { modes: data.modes, defaultMode: data.defaultMode, deliveryFee: data.deliveryFee }
}

/**
 * Cafe with tables, or a stall / cart / vending zone without them. A stall has
 * no dine-in, no table QRs and no table booking: customers order ahead and
 * pick up with a token.
 */
function ShopTypeCard({ data }: { data: ServiceSettings }) {
  const update = useUpdateServiceSettings()
  const layout = data.layout ?? 'tables'

  function choose(next: ShopLayout) {
    if (next === layout) return
    update.mutate(
      { ...keep(data), layout: next },
      {
        onSuccess: () =>
          toast.success(next === 'counter' ? 'Saved: no tables. Customers order ahead and pick up.' : 'Saved: cafe with tables.'),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  return (
    <Card className="space-y-4" padding="lg">
      <div>
        <h2 className="text-body-lg font-semibold text-foreground">1. Your shop type</h2>
        <p className="text-caption text-text-secondary">This decides what customers see when they order from your link.</p>
      </div>
      <div className="grid gap-3 sm:grid-cols-2">
        {([
          { key: 'tables', icon: Armchair, title: 'Cafe with tables', body: 'Customers sit and order from the table QR, or order ahead for pickup.' },
          { key: 'counter', icon: Truck, title: 'No tables · stall / cart', body: 'Momos, chaat, food cart, vending zone. Customer orders ahead, waits, picks up.' },
        ] as const).map((opt) => {
          const active = layout === opt.key
          const Icon = opt.icon
          return (
            <button
              key={opt.key}
              type="button"
              onClick={() => choose(opt.key)}
              disabled={update.isPending}
              aria-pressed={active}
              className={cn(
                'flex flex-col gap-1.5 rounded-xl border-2 p-4 text-left transition-colors disabled:opacity-60',
                active ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface-muted',
              )}
            >
              <Icon className={cn('size-6', active ? 'text-primary' : 'text-text-muted')} aria-hidden />
              <span className="text-body font-semibold text-foreground">{opt.title}</span>
              <span className="text-caption text-text-secondary">{opt.body}</span>
            </button>
          )
        })}
      </div>
      {layout === 'counter' && (
        <p className="rounded-xl bg-surface-muted p-3 text-caption text-text-secondary">
          No tables: dine-in, table QRs and table booking are hidden. Customers get pickup with a token number.
        </p>
      )}
    </Card>
  )
}

/* ------------------------------------------------------------------ timer -- */

const PREP_CHOICES = [5, 10, 15, 20, 30] as const

/** The usual making time, and what the customer sees while they wait. */
function TimerCard({ data }: { data: ServiceSettings }) {
  const update = useUpdateServiceSettings()
  const [minutes, setMinutes] = useState(15)
  const [custom, setCustom] = useState('')
  const [countdown, setCountdown] = useState(true)
  const [later, setLater] = useState(true)
  const [ring, setRing] = useState(true)
  const [shopTimer, setShopTimer] = useState(false)

  useEffect(() => {
    setMinutes(data.prepMinutes ?? 15)
    setCustom(PREP_CHOICES.includes((data.prepMinutes ?? 15) as (typeof PREP_CHOICES)[number]) ? '' : String(data.prepMinutes))
    setCountdown(data.showCountdown ?? true)
    setLater(data.pickupLater ?? true)
    setRing(data.lateRing ?? true)
    setShopTimer(data.shopTimer ?? false)
  }, [data])

  const customNumber = Number(custom)
  const usingCustom = custom !== ''
  const customValid = Number.isInteger(customNumber) && customNumber >= PREP_MIN && customNumber <= PREP_MAX
  const chosen = usingCustom ? customNumber : minutes

  function save() {
    if (usingCustom && !customValid) {
      toast.error(`Making time must be ${PREP_MIN} to ${PREP_MAX} minutes.`)
      return
    }
    update.mutate(
      { ...keep(data), prepMinutes: chosen, showCountdown: countdown, pickupLater: later, lateRing: ring, shopTimer },
      {
        onSuccess: () => toast.success('Timer settings saved'),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  const toggles = [
    { key: 'shopTimer', icon: Timer, on: shopTimer, set: setShopTimer, title: 'Show the timer on the Orders page', body: 'Off: cards stay short — pick minutes, countdown, +5 min are hidden' },
    { key: 'countdown', icon: Eye, on: countdown, set: setCountdown, title: 'Customer sees a live countdown', body: '“Ready in 14:32” on their order screen' },
    { key: 'later', icon: CalendarClock, on: later, set: setLater, title: 'Customer can pick a pickup time', body: '“As soon as possible” or a time later today' },
    { key: 'ring', icon: BellRing, on: ring, set: setRing, title: 'Ring when an order is late', body: 'The card turns red and rings once when time is up' },
  ]

  return (
    <Card className="space-y-4" padding="lg">
      <div>
        <h2 className="flex items-center gap-2 text-body-lg font-semibold text-foreground">
          <Timer className="size-5 text-primary" aria-hidden /> 3. Timer (making time)
        </h2>
        <p className="text-caption text-text-secondary">
          Pre-picked when you accept an order. You can pick other minutes on each order.
        </p>
      </div>
      <div className="space-y-2">
        <p className="text-caption font-medium text-foreground">Usual making time</p>
        <div className="flex flex-wrap gap-2">
          {PREP_CHOICES.map((m) => {
            const active = !usingCustom && minutes === m
            return (
              <button
                key={m}
                type="button"
                onClick={() => {
                  setMinutes(m)
                  setCustom('')
                }}
                aria-pressed={active}
                className={cn(
                  'h-10 rounded-full border px-4 text-caption font-semibold transition-colors',
                  active ? 'border-2 border-primary bg-primary-soft text-primary' : 'border-border bg-surface hover:bg-surface-muted',
                )}
              >
                {m} min
              </button>
            )
          })}
          <label className="flex items-center gap-1.5">
            <span className="sr-only">Other minutes</span>
            <Input
              inputMode="numeric"
              value={custom}
              onChange={(e) => setCustom(e.target.value.replace(/\D/g, '').slice(0, 3))}
              placeholder="Other"
              aria-invalid={usingCustom && !customValid}
              className="h-10 w-24"
            />
            <span className="text-caption text-text-muted">min</span>
          </label>
        </div>
      </div>
      <div className="space-y-2">
        {toggles.map((t) => {
          const Icon = t.icon
          return (
            <label key={t.key} className="flex items-center justify-between gap-4 rounded-xl border border-border p-3">
              <span className="flex min-w-0 items-start gap-3">
                <Icon className="mt-0.5 size-4 shrink-0 text-text-muted" aria-hidden />
                <span className="min-w-0">
                  <span className="block text-caption font-medium text-foreground">{t.title}</span>
                  <span className="block text-small text-text-secondary">{t.body}</span>
                </span>
              </span>
              <Switch checked={t.on} onCheckedChange={t.set} aria-label={t.title} />
            </label>
          )
        })}
      </div>
      <div className="flex justify-end">
        <Button onClick={save} isLoading={update.isPending}>
          Save timer
        </Button>
      </div>
    </Card>
  )
}

/** A stall needs no table QRs: the shop's own QR / link is the one to put up. */
function CounterQrNote() {
  return (
    <Card className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between" padding="lg">
      <div className="flex items-start gap-3">
        <span className="grid size-10 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
          <QrIcon className="size-5" aria-hidden />
        </span>
        <div>
          <h2 className="text-body-lg font-semibold text-foreground">No table QRs needed</h2>
          <p className="text-caption text-text-secondary">
            Put up your shop’s own QR or share your link. Customers order ahead, pay the advance and pick up with their token.
          </p>
        </div>
      </div>
      <Button asChild variant="outline" className="shrink-0">
        <Link to={ROUTES.owner.qr}>Get my shop QR</Link>
      </Button>
    </Card>
  )
}

/* ---------------------------------------------------------------- payment -- */

/** Mirrors BusinessServiceSetting::PARTIAL_MIN / PARTIAL_MAX on the server. */
const PARTIAL_MIN = 10
const PARTIAL_MAX = 90

/**
 * How the shop is paid for orders: all of it online, or an advance with the
 * rest at the counter -- and whether cash is still taken at all.
 */
function PaymentSettingsCard() {
  const { data } = useServiceSettings()
  const update = useUpdateServiceSettings()
  const { data: config } = useAppConfig()
  const gatewayLive = config?.payments.razorpay ?? false

  const [mode, setMode] = useState<PaymentMode>('full')
  const [percent, setPercent] = useState('50')
  const [cod, setCod] = useState(true)

  useEffect(() => {
    if (!data) return
    setMode(data.paymentMode ?? 'full')
    setPercent(String(data.partialPercent ?? 50))
    setCod(data.codEnabled ?? true)
  }, [data])

  const percentNumber = Number(percent)
  const percentValid =
    Number.isInteger(percentNumber) && percentNumber >= PARTIAL_MIN && percentNumber <= PARTIAL_MAX

  function save() {
    if (!data) return
    if (mode === 'partial' && !percentValid) {
      toast.error(`The advance must be between ${PARTIAL_MIN}% and ${PARTIAL_MAX}%.`)
      return
    }
    update.mutate(
      {
        // The endpoint also takes the service modes; send the saved ones so this
        // card changes payment and nothing else.
        ...keep(data),
        paymentMode: mode,
        partialPercent: mode === 'partial' ? percentNumber : undefined,
        codEnabled: cod,
      },
      {
        onSuccess: () => toast.success('Payment settings saved'),
        onError: (e) => toast.error(e instanceof Error ? e.message : 'Could not save payment settings.'),
      },
    )
  }

  return (
    <Card className="space-y-4" padding="lg">
      <div>
        <h2 className="text-body-lg font-semibold text-foreground">4. Payment (Listee Pay)</h2>
        <p className="text-caption text-text-secondary">
          Online orders are paid with Listee Pay (UPI / cards). Take the whole amount, or an advance with the rest at the
          counter. An advance reaches you once you complete the order.
        </p>
      </div>

      {!gatewayLive && (
        // Without a gateway the shop's choice has nothing to act on, and the
        // server offers cash regardless -- say so, rather than let a shop that
        // turned cash off think it now only takes card.
        <p className="rounded-xl bg-warning/10 px-3 py-2 text-caption text-foreground">
          Online payments are not live yet. Until they are, customers pay at the counter
          whatever you choose here.
        </p>
      )}

      <div className="grid gap-2 sm:grid-cols-2">
        {([
          { key: 'full', title: 'Full bill', body: 'The whole order is paid online before you make it.' },
          { key: 'partial', title: 'Advance only', body: 'An advance online, the rest at the counter.' },
        ] as const).map((opt) => (
          <button
            key={opt.key}
            type="button"
            onClick={() => setMode(opt.key)}
            aria-pressed={mode === opt.key}
            className={cn(
              'rounded-xl border p-3 text-left transition-colors',
              mode === opt.key ? 'border-primary bg-primary-soft' : 'border-border hover:bg-surface-muted',
            )}
          >
            <p className="text-caption font-semibold text-foreground">{opt.title}</p>
            <p className="text-small text-text-secondary">{opt.body}</p>
          </button>
        ))}
      </div>

      {mode === 'partial' && (
        <div className="space-y-1.5">
          <Label htmlFor="partial-percent">Advance to take online (%)</Label>
          <Input
            id="partial-percent"
            type="number"
            inputMode="numeric"
            min={PARTIAL_MIN}
            max={PARTIAL_MAX}
            value={percent}
            onChange={(e) => setPercent(e.target.value)}
            aria-invalid={!percentValid}
            className="max-w-[140px]"
          />
          <p className={cn('text-small', percentValid ? 'text-text-muted' : 'text-danger')}>
            Between {PARTIAL_MIN}% and {PARTIAL_MAX}%. On a ₹200 order,{' '}
            {percentValid ? `₹${Math.ceil((200 * percentNumber) / 100)} is paid now` : 'enter a valid share'}.
          </p>
        </div>
      )}

      <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
        <span className="min-w-0">
          <span className="block text-caption font-medium text-foreground">Cash on delivery / at counter</span>
          <span className="text-small text-text-secondary">
            {cod
              ? 'Customers can choose to pay the whole order in cash.'
              : 'Every order is paid online as set above.'}
          </span>
        </span>
        <Switch checked={cod} onCheckedChange={setCod} aria-label="Allow cash on delivery" />
      </label>

      <div className="flex justify-end">
        <Button onClick={save} isLoading={update.isPending}>
          Save payment settings
        </Button>
      </div>
    </Card>
  )
}

/* ------------------------------------------------------------------ modes -- */

function ServiceModesCard() {
  const { data } = useServiceSettings()
  const update = useUpdateServiceSettings()

  const [enabled, setEnabled] = useState<Record<ServiceType, boolean>>({
    pickup: true,
    dine_in: false,
    takeaway: false,
    delivery: false,
  })
  const [defaultMode, setDefaultMode] = useState<ServiceType>('pickup')
  const [deliveryFee, setDeliveryFee] = useState('0')
  const isCounter = data?.layout === 'counter'

  // Sync local form from server whenever it (re)loads.
  useEffect(() => {
    if (!data) return
    setEnabled({
      pickup: true,
      dine_in: data.modes.includes('dine_in'),
      takeaway: data.modes.includes('takeaway'),
      delivery: data.modes.includes('delivery'),
    })
    setDefaultMode(data.defaultMode)
    // Free delivery shows as an empty box, not "0".
    setDeliveryFee(data.deliveryFee ? String(data.deliveryFee) : '')
  }, [data])

  const enabledList = useMemo(
    () => SERVICE_TYPES.filter((t) => enabled[t] && !(isCounter && t === 'dine_in')),
    [enabled, isCounter],
  )

  function toggle(mode: ServiceType, next: boolean) {
    if (mode === 'pickup') return // pickup is the always-on floor
    setEnabled((prev) => ({ ...prev, [mode]: next }))
    // If we just disabled the default mode, fall back to pickup.
    if (!next && defaultMode === mode) setDefaultMode('pickup')
  }

  function save() {
    const fee = Math.max(0, Number(deliveryFee) || 0)
    const finalDefault = enabledList.includes(defaultMode) ? defaultMode : enabledList[0]
    update.mutate(
      { modes: enabledList, defaultMode: finalDefault, deliveryFee: fee },
      {
        onSuccess: () => toast.success('Service settings saved'),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  return (
    <Card className="space-y-4" padding="lg">
      <div>
        <h2 className="text-body-lg font-semibold text-foreground">2. Order types customers can pick</h2>
        <p className="text-caption text-text-secondary">Turn on every way your shop serves.</p>
      </div>

      <div className="space-y-2">
        {SERVICE_TYPES.filter((mode) => !(isCounter && mode === 'dine_in')).map((mode) => {
          const meta = SERVICE_META[mode]
          const Icon = meta.icon
          const isPickup = mode === 'pickup'
          const isDelivery = mode === 'delivery'
          return (
            <div
              key={mode}
              className={cn(
                'rounded-xl border bg-surface transition-colors',
                isDelivery && enabled.delivery ? 'border-primary/40' : 'border-border',
              )}
            >
              <div className="flex items-center justify-between gap-4 p-3">
                <span className="flex min-w-0 items-center gap-3">
                  <span
                    className={cn(
                      'grid size-9 shrink-0 place-items-center rounded-lg',
                      isDelivery && enabled.delivery ? 'bg-primary text-primary-foreground' : 'bg-surface-muted text-text-secondary',
                    )}
                  >
                    <Icon className="size-4" aria-hidden />
                  </span>
                  <span className="min-w-0">
                    <span className="flex items-center gap-2 text-body font-medium text-foreground">
                      {isDelivery ? 'Home delivery' : meta.label}
                      {isPickup && <Badge tone="neutral">Always on</Badge>}
                    </span>
                    <span className="block truncate text-caption text-text-muted">
                      {isDelivery ? 'Customers share address, location & mobile' : meta.hint}
                    </span>
                  </span>
                </span>
                <Switch checked={enabled[mode]} disabled={isPickup} onCheckedChange={(v) => toggle(mode, v)} />
              </div>

              {/* Delivery on → its charge, right where they switched it on. Optional: blank is free. */}
              {isDelivery && enabled.delivery && (
                <div className="space-y-1.5 border-t border-border px-3 pb-3 pt-3">
                  <Label htmlFor="delivery-fee" className="flex items-center gap-1.5">
                    <Bike className="size-3.5 text-text-muted" aria-hidden /> Delivery charge (optional)
                  </Label>
                  <div className="relative max-w-[200px]">
                    <span className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 font-semibold text-text-secondary">₹</span>
                    <Input
                      id="delivery-fee"
                      inputMode="decimal"
                      value={deliveryFee}
                      onChange={(e) => setDeliveryFee(e.target.value.replace(/[^\d.]/g, ''))}
                      placeholder="Free"
                      className="pl-8"
                    />
                  </div>
                  <p className="text-small text-text-muted">
                    {Number(deliveryFee) > 0
                      ? `₹${Number(deliveryFee)} is added to every delivery order.`
                      : 'Leave empty for free delivery.'}
                  </p>
                </div>
              )}
            </div>
          )
        })}
      </div>

      {/* Default mode */}
      <div className="grid gap-4 sm:grid-cols-2">
        <label className="space-y-1">
          <span className="text-caption font-medium text-foreground">Default at checkout</span>
          <select
            value={defaultMode}
            onChange={(e) => setDefaultMode(e.target.value as ServiceType)}
            className="h-13 w-full rounded-input border border-border bg-surface px-4 text-body text-foreground focus:border-primary focus:outline-none"
          >
            {enabledList.map((t) => (
              <option key={t} value={t}>
                {SERVICE_META[t].label}
              </option>
            ))}
          </select>
        </label>
      </div>

      <div className="flex justify-end">
        <Button onClick={save} isLoading={update.isPending}>
          Save
        </Button>
      </div>
    </Card>
  )
}

/* ----------------------------------------------------------------- tables -- */

function TablesSection({ dineInEnabled, tables }: { dineInEnabled: boolean; tables: OwnerTable[] }) {
  const create = useCreateTable()
  const updateTable = useUpdateTable()
  const del = useDeleteTable()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<OwnerTable | null>(null)
  const [qrTable, setQrTable] = useState<OwnerTable | null>(null)
  const [deleting, setDeleting] = useState<OwnerTable | null>(null)

  function openAdd() {
    setEditing(null)
    setFormOpen(true)
  }
  function openEdit(t: OwnerTable) {
    setEditing(t)
    setFormOpen(true)
  }

  function submit(input: { label: string; capacity: number | null; status: 'active' | 'inactive' }) {
    const onError = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    if (editing) {
      updateTable.mutate(
        { id: editing.id, input },
        { onSuccess: () => { toast.success('Table updated'); setFormOpen(false) }, onError },
      )
    } else {
      create.mutate(
        { label: input.label, capacity: input.capacity },
        { onSuccess: () => { toast.success('Table added'); setFormOpen(false) }, onError },
      )
    }
  }

  return (
    <Card className="space-y-4" padding="lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-body-lg font-semibold text-foreground">Dining tables</h2>
          <p className="text-caption text-text-secondary">
            Each table gets a QR — customers scan it to order straight to that table.
          </p>
        </div>
        <Button size="sm" leftIcon={<Plus className="size-4" />} onClick={openAdd}>
          Add table
        </Button>
      </div>

      {!dineInEnabled && (
        <p className="flex items-start gap-2 rounded-xl bg-info-soft p-3 text-caption text-info">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>Turn on <strong>Dine-in</strong> above for these tables to appear at checkout. You can still set them up now.</span>
        </p>
      )}

      {tables.length === 0 ? (
        <EmptyState
          icon={<QrIcon className="size-7" />}
          title="No tables yet"
          description="Add your first table to generate its QR code."
        />
      ) : (
        <Stagger className="grid gap-3 sm:grid-cols-2">
          {tables.map((t) => (
            <StaggerItem key={t.id}>
              <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                <div className="min-w-0">
                  <p className="flex items-center gap-2 text-body font-medium text-foreground">
                    {t.label}
                    {t.status === 'inactive' && <Badge tone="neutral">Off</Badge>}
                  </p>
                  <p className="text-caption text-text-muted">
                    {t.capacity ? `${t.capacity} seats · ` : ''}{t.scanCount} scans
                  </p>
                </div>
                <div className="flex shrink-0 items-center gap-1">
                  <Button size="sm" variant="ghost" aria-label="Show QR" onClick={() => setQrTable(t)}>
                    <QrIcon className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Edit" onClick={() => openEdit(t)}>
                    <Pencil className="size-4" />
                  </Button>
                  <Button size="sm" variant="ghost" aria-label="Delete" onClick={() => setDeleting(t)}>
                    <Trash2 className="size-4 text-destructive" />
                  </Button>
                </div>
              </div>
            </StaggerItem>
          ))}
        </Stagger>
      )}

      <TableFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        table={editing}
        busy={create.isPending || updateTable.isPending}
        onSubmit={submit}
      />

      <TableQrDialog table={qrTable} onClose={() => setQrTable(null)} />

      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(o) => !o && setDeleting(null)}
        title="Delete this table?"
        description={`“${deleting?.label}” and its QR will stop working. Existing orders keep their record.`}
        confirmLabel="Delete"
        onConfirm={() => {
          if (!deleting) return
          del.mutate(deleting.id, {
            onSuccess: () => toast.success('Table deleted'),
            onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
          })
          setDeleting(null)
        }}
      />
    </Card>
  )
}

function TableFormDialog({
  open,
  onOpenChange,
  table,
  busy,
  onSubmit,
}: {
  open: boolean
  onOpenChange: (open: boolean) => void
  table: OwnerTable | null
  busy?: boolean
  onSubmit: (input: { label: string; capacity: number | null; status: 'active' | 'inactive' }) => void
}) {
  const [label, setLabel] = useState('')
  const [capacity, setCapacity] = useState('')
  const [status, setStatus] = useState<'active' | 'inactive'>('active')

  useEffect(() => {
    if (open) {
      setLabel(table?.label ?? '')
      setCapacity(table?.capacity ? String(table.capacity) : '')
      setStatus(table?.status ?? 'active')
    }
  }, [open, table])

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{table ? 'Edit table' : 'Add table'}</DialogTitle>
          <DialogDescription>Name it however you call it — “Table 5”, “T1”, “Rooftop 2”.</DialogDescription>
        </DialogHeader>

        <div className="space-y-3">
          <label className="space-y-1">
            <span className="text-caption font-medium text-foreground">Label</span>
            <Input value={label} onChange={(e) => setLabel(e.target.value)} placeholder="Table 5" maxLength={40} />
          </label>
          <label className="space-y-1">
            <span className="text-caption font-medium text-foreground">Seats (optional)</span>
            <Input type="number" min={1} value={capacity} onChange={(e) => setCapacity(e.target.value)} placeholder="4" />
          </label>
          {table && (
            <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
              <span className="text-caption font-medium text-foreground">Active</span>
              <Switch checked={status === 'active'} onCheckedChange={(v) => setStatus(v ? 'active' : 'inactive')} />
            </label>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="ghost" onClick={() => onOpenChange(false)} disabled={busy}>
            Cancel
          </Button>
          <Button
            isLoading={busy}
            disabled={!label.trim()}
            onClick={() =>
              onSubmit({
                label: label.trim(),
                capacity: capacity ? Math.max(1, Number(capacity)) : null,
                status,
              })
            }
          >
            {table ? 'Save' : 'Add'}
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}

function TableQrDialog({ table, onClose }: { table: OwnerTable | null; onClose: () => void }) {
  const [dataUrl, setDataUrl] = useState<string | null>(null)

  useEffect(() => {
    setDataUrl(null)
    if (!table?.qrUrl) return
    let active = true
    void generateQrDataUrl(table.qrUrl).then((url) => {
      if (active) setDataUrl(url)
    })
    return () => {
      active = false
    }
  }, [table])

  async function copyLink() {
    if (!table?.qrUrl) return
    try {
      await navigator.clipboard.writeText(table.qrUrl)
      toast.success('Link copied')
    } catch {
      /* clipboard denied — no-op */
    }
  }

  return (
    <Dialog open={table !== null} onOpenChange={(o) => !o && onClose()}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>{table?.label} QR</DialogTitle>
          <DialogDescription>Print it and place it on the table. Scanning opens the menu bound to this table.</DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl bg-white p-4 shadow-soft">
            {dataUrl ? (
              <img src={dataUrl} alt={`QR for ${table?.label}`} className="size-52" width={208} height={208} />
            ) : (
              <div className="grid size-52 place-items-center">
                <Spinner size={28} />
              </div>
            )}
          </div>
          {table?.qrUrl && <p className="max-w-xs break-all text-center text-small text-text-muted">{table.qrUrl}</p>}
        </div>

        <div className="flex justify-end gap-2">
          <Button variant="outline" leftIcon={<Link2 className="size-4" />} onClick={() => void copyLink()}>
            Copy link
          </Button>
          <Button
            leftIcon={<Download className="size-4" />}
            disabled={!dataUrl}
            onClick={() => dataUrl && table && downloadDataUrl(dataUrl, `${table.label.replace(/\s+/g, '-').toLowerCase()}-qr.png`)}
          >
            PNG
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
