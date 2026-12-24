import { useEffect, useRef, useState } from 'react'
import { Armchair, Minus, Percent, Plus, ReceiptText, Trash2, User } from 'lucide-react'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Spinner } from '@/components/feedback/Spinner'
import { useProductCategories, useProducts } from '@/features/owner/hooks/useProducts'
import { useCombos } from '@/features/owner/hooks/useCombos'
import { useTables } from '@/features/owner/hooks/useServiceSettings'
import { useEditOrder, useOrderStatus } from '@/features/owner/hooks/useOrders'
import type { Order, OrderEditInput } from '@/features/owner/orderTypes'
import type { Product } from '@/features/owner/productTypes'
import { CancelOrderDialog } from './CancelOrderDialog'
import { MenuPicker, type MenuPickerHandle, type PickedLine } from '@/features/pos/MenuPicker'
import { OptionsDialog } from '@/features/pos/OptionsDialog'
import { useKotFor } from '@/features/pos/usePrintOrder'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

interface Added extends PickedLine {
  key: string
}

const money = (n: number) => `₹${Math.round(n * 100) / 100}`

/**
 * POS: change an order still in play — the same fast menu as a new bill
 * (sections, search, keys) on the left, the order on the right: its items,
 * table, customer and the shop's discount. Ctrl+Enter saves. The server works
 * the bill out again.
 */
export function EditOrderDialog({
  order,
  onClose,
  onCancelled,
}: {
  order: Order | null
  onClose: () => void
  /** Every item was taken off, so the whole order was cancelled. */
  onCancelled?: (order: Order) => void
}) {
  const { data: tables } = useTables()
  const { data: products = [], isLoading: menuLoading } = useProducts()
  const { data: combos = [] } = useCombos()
  const { data: categories } = useProductCategories()
  const edit = useEditOrder()
  const setStatus = useOrderStatus()
  const [cancelAsk, setCancelAsk] = useState(false)
  const kotFor = useKotFor()
  const menu = useRef<MenuPickerHandle>(null)
  const [table, setTable] = useState<string | null | undefined>(undefined)
  const [qty, setQty] = useState<Record<number, number>>({})
  const [added, setAdded] = useState<Added[]>([])
  const [pane, setPane] = useState<'menu' | 'order'>('menu')
  const [picking, setPicking] = useState<{
    product: Product
    quantity: number
    variant?: string
  } | null>(null)
  const [name, setName] = useState('')
  const [phone, setPhone] = useState('')
  const [discType, setDiscType] = useState<'percent' | 'amount'>('percent')
  const [discValue, setDiscValue] = useState('')
  const [discReason, setDiscReason] = useState('')

  useEffect(() => {
    setTable(undefined)
    setQty({})
    setAdded([])
    setCancelAsk(false)
    setPane('menu')
    setName(order?.customerName ?? '')
    setPhone(order?.deliveryPhone ?? '')
    setDiscType(
      order?.manualDiscountPercent != null || !order?.manualDiscount ? 'percent' : 'amount',
    )
    setDiscValue(
      order?.manualDiscountPercent != null
        ? String(order.manualDiscountPercent)
        : order?.manualDiscount
          ? String(order.manualDiscount)
          : '',
    )
    setDiscReason(order?.discountReason ?? '')
    // Only when another order opens; typing must not be reset by a refresh.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.id])

  if (!order) return null

  const activeTables = (tables ?? []).filter((t) => t.status === 'active')
  const currentTableId = activeTables.find((t) => t.label === (order.tableBase ?? order.tableLabel))?.id ?? null
  const pickedTable = table === undefined ? currentTableId : table

  const lines = order.items.filter((i) => i.id !== undefined)
  const changedQty = Object.entries(qty).filter(
    ([id, q]) => lines.find((l) => l.id === Number(id))?.quantity !== q,
  )
  const tableChanged = table !== undefined && table !== currentTableId
  // An order from the customer's own Listee account keeps its number.
  const fromAccount = order.source === 'app' && order.hasMobile
  const phoneDigits = phone.replace(/\D/g, '').slice(-10)
  const phoneBad = phone.trim() !== '' && phoneDigits.length !== 10
  const nameChanged = name.trim() !== (order.customerName ?? '').trim()
  const phoneChanged = !fromAccount && phoneDigits !== (order.deliveryPhone ?? '')
  const oldDisc =
    order.manualDiscountPercent != null ? order.manualDiscountPercent : (order.manualDiscount ?? 0)
  const oldType =
    order.manualDiscountPercent != null || !order.manualDiscount ? 'percent' : 'amount'
  const discNum = Number(discValue || 0)
  const discChanged =
    discNum !== oldDisc ||
    (discNum > 0 && discType !== oldType) ||
    (discNum > 0 && discReason.trim() !== (order.discountReason ?? ''))
  const discBad =
    discValue !== '' &&
    (Number.isNaN(discNum) || discNum < 0 || (discType === 'percent' && discNum > 100))
  const dirty =
    tableChanged ||
    changedQty.length > 0 ||
    added.length > 0 ||
    nameChanged ||
    phoneChanged ||
    discChanged
  const estimate =
    lines.reduce((sum, l) => sum + l.unitPrice * (qty[l.id!] ?? l.quantity), 0) +
    added.reduce((sum, a) => sum + a.unitPrice * a.quantity, 0)
  const discEstimate =
    discNum > 0
      ? discType === 'percent'
        ? (estimate * Math.min(discNum, 100)) / 100
        : Math.min(discNum, estimate)
      : 0
  const itemCount =
    lines.reduce((s, l) => s + (qty[l.id!] ?? l.quantity), 0) +
    added.reduce((s, a) => s + a.quantity, 0)

  // A bill with no item left is a cancelled order: ask that, never save it empty.
  const nothingLeft = lines.length > 0 && itemCount === 0

  // On the order already (by name) plus what is being added now.
  const qtyOf = (type: 'product' | 'combo', id: string) => {
    const now = added
      .filter((a) => a.type === type && a.id === id)
      .reduce((s, a) => s + a.quantity, 0)
    const dish =
      type === 'product' ? products.find((p) => p.id === id) : combos.find((c) => c.id === id)
    const before = dish
      ? lines
          .filter((l) => l.name === dish.name || l.name.startsWith(`${dish.name} (`))
          .reduce((s, l) => s + (qty[l.id!] ?? l.quantity), 0)
      : 0
    return now + before
  }

  function add(line: PickedLine) {
    const key = [
      line.type,
      line.id,
      line.variant ?? '',
      [...(line.addons ?? [])].sort().join(','),
    ].join('|')
    setAdded((list) => {
      const hit = list.find((a) => a.key === key)
      if (hit)
        return list.map((a) => (a.key === key ? { ...a, quantity: a.quantity + line.quantity } : a))
      return [...list, { ...line, key }]
    })
  }

  function save() {
    if (!order || !dirty || edit.isPending) return
    if (nothingLeft) return setCancelAsk(true)
    if (phoneBad || discBad) return
    const input: OrderEditInput = {}
    if (tableChanged) input.table = table ?? null
    if (changedQty.length)
      input.quantities = Object.fromEntries(changedQty.map(([id, q]) => [id, q]))
    if (changedQty.length && kotFor(order)) input.askCancelKot = true
    if (added.length) {
      input.add = added.map((a) => ({
        type: a.type,
        id: a.id,
        quantity: a.quantity,
        variant: a.variant,
        addons: a.addons?.length ? a.addons : undefined,
      }))
    }
    if (nameChanged) input.customerName = name.trim()
    if (phoneChanged) input.customerPhone = phoneDigits
    if (discChanged)
      input.discount = { type: discType, value: discNum, reason: discReason.trim() || undefined }
    edit.mutate(
      { id: order.id, input },
      {
        onSuccess: (o) => {
          toast.success(`Order #${o.token} updated · ₹${o.total}`)
          onClose()
        },
        onError: (err) =>
          toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        // Phone: the whole screen, like a page. Laptop: a wide two-pane box.
        className="inset-0 flex h-dvh max-h-dvh w-screen max-w-none translate-x-0 translate-y-0 flex-col gap-2 overflow-hidden rounded-none p-3 sm:max-w-none md:inset-auto md:top-[50%] md:left-[50%] md:h-[92dvh] md:w-[96vw] md:max-w-6xl md:translate-x-[-50%] md:translate-y-[-50%] md:gap-3 md:rounded-2xl md:p-4"
        onEscapeKeyDown={(e) => {
          // Esc in the search clears it first; it doesn't throw away the changes.
          const el = document.activeElement as HTMLInputElement | null
          if (el?.tagName === 'INPUT' && el.value) e.preventDefault()
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
            e.preventDefault()
            save()
          } else if (e.key === 'F2') {
            e.preventDefault()
            menu.current?.focusSearch()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className="pr-8 text-left">
            Edit order #{order.token}
            {order.serial ? (
              <span className="ml-2 text-text-muted">· No. {order.serial}</span>
            ) : null}
            {order.tableLabel ? (
              <span className="ml-2 text-primary">· Table {order.tableLabel}</span>
            ) : null}
          </DialogTitle>
          <DialogDescription className="hidden md:block">
            Add from the menu (type + Enter), change quantities, the table, customer or discount.
            Ctrl+Enter saves.
          </DialogDescription>
        </DialogHeader>

        {/* Phone: one pane at a time. */}
        <div className="grid shrink-0 grid-cols-2 rounded-xl bg-surface-muted p-1 md:hidden" role="tablist">
          {(
            [
              ['menu', 'Add from menu'],
              ['order', `Order · ${itemCount} items`],
            ] as const
          ).map(([k, label]) => (
            <button
              key={k}
              type="button"
              role="tab"
              aria-selected={pane === k}
              onClick={() => setPane(k)}
              className={cn('rounded-lg py-2 text-caption font-bold', pane === k ? 'bg-surface text-foreground shadow-soft' : 'text-text-secondary')}
            >
              {label}
              {k === 'order' && added.length > 0 && <span className="ml-1 text-success">+{added.reduce((s, a) => s + a.quantity, 0)}</span>}
            </button>
          ))}
        </div>

        <div className="flex min-h-0 flex-1 flex-col gap-3 md:grid md:grid-cols-[1fr_360px] md:grid-rows-[minmax(0,1fr)] md:gap-4">
          {menuLoading ? (
            <div className={cn('grid min-h-0 flex-1 place-items-center', pane !== 'menu' && 'hidden md:grid')}>
              <Spinner size={28} label="Loading the menu" />
            </div>
          ) : (
            <MenuPicker
              ref={menu}
              compact
              autoFocus
              products={products}
              combos={combos}
              categories={categories}
              qtyOf={qtyOf}
              className={cn('min-h-0 flex-1 md:h-full', pane !== 'menu' && 'hidden md:flex')}
              onPick={add}
              onOptions={(product, quantity, variant) => setPicking({ product, quantity, variant })}
            />
          )}

          <div className={cn('flex min-h-0 flex-col gap-3', pane === 'order' ? 'flex-1' : 'shrink-0', 'md:h-full')}>
            <div className={cn('min-h-0 flex-1 space-y-3 overflow-y-auto pr-1', pane !== 'order' && 'hidden md:block')}>
              <section className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                  <ReceiptText className="size-4 text-text-muted" aria-hidden /> On this order ·{' '}
                  {itemCount} items
                </p>
                <ul className="divide-y divide-border rounded-xl border border-border">
                  {lines.map((l) => {
                    const q = qty[l.id!] ?? l.quantity
                    return (
                      <li
                        key={l.id}
                        className={cn(
                          'flex items-center gap-2 px-2.5 py-1.5',
                          q === 0 && 'opacity-50',
                        )}
                      >
                        <span
                          className={cn(
                            'min-w-0 flex-1 truncate text-caption',
                            q === 0 && 'line-through',
                          )}
                        >
                          {l.name}
                        </span>
                        <Stepper
                          value={q}
                          onChange={(v) => setQty((s) => ({ ...s, [l.id!]: v }))}
                        />
                        <span className="w-14 text-right text-caption tabular-nums">
                          {money(l.unitPrice * q)}
                        </span>
                      </li>
                    )
                  })}
                  {added.map((a) => (
                    <li key={a.key} className="flex items-center gap-2 bg-success/5 px-2.5 py-1.5">
                      <span className="min-w-0 flex-1 truncate text-caption font-medium text-success">
                        + {a.name}
                      </span>
                      <Stepper
                        value={a.quantity}
                        onChange={(v) =>
                          setAdded((list) =>
                            v === 0
                              ? list.filter((x) => x.key !== a.key)
                              : list.map((x) => (x.key === a.key ? { ...x, quantity: v } : x)),
                          )
                        }
                      />
                      <span className="w-14 text-right text-caption tabular-nums">
                        {money(a.unitPrice * a.quantity)}
                      </span>
                    </li>
                  ))}
                  {lines.length + added.length === 0 && (
                    <li className="px-3 py-4 text-center text-caption text-text-muted">
                      No items yet.
                    </li>
                  )}
                </ul>
              </section>

              {order.serviceType !== 'delivery' && activeTables.length > 0 && (
                <section className="space-y-1.5">
                  <p className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                    <Armchair className="size-4 text-text-muted" aria-hidden /> Table
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {activeTables.map((t) => (
                      <button
                        key={t.id}
                        type="button"
                        onClick={() => setTable(t.id)}
                        className={cn(
                          'rounded-lg border px-2.5 py-1.5 text-small font-bold transition-colors',
                          pickedTable === t.id
                            ? 'border-primary bg-primary text-primary-foreground'
                            : 'border-border bg-surface text-foreground hover:bg-surface-muted',
                        )}
                      >
                        {t.label}
                      </button>
                    ))}
                    {pickedTable && (
                      <button
                        type="button"
                        onClick={() => setTable(null)}
                        className="px-1.5 text-small text-text-muted underline"
                      >
                        No table
                      </button>
                    )}
                  </div>
                </section>
              )}

              <section className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                  <User className="size-4 text-text-muted" aria-hidden /> Customer
                </p>
                <div className="grid grid-cols-2 gap-2">
                  <Input
                    value={name}
                    maxLength={80}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="Name"
                    aria-label="Customer name"
                  />
                  <Input
                    value={fromAccount ? 'Listee account' : phone}
                    disabled={fromAccount}
                    inputMode="tel"
                    maxLength={16}
                    onChange={(e) => setPhone(e.target.value.replace(/[^\d+\s]/g, ''))}
                    placeholder="Mobile (10 digits)"
                    aria-label="Customer mobile"
                    aria-invalid={phoneBad}
                  />
                </div>
                {phoneBad && (
                  <p className="text-small text-destructive">Enter a 10-digit mobile number.</p>
                )}
              </section>

              <section className="space-y-1.5">
                <p className="flex items-center gap-1.5 text-caption font-semibold text-foreground">
                  <Percent className="size-4 text-text-muted" aria-hidden /> Shop discount
                </p>
                <div className="flex items-center gap-2">
                  <div className="inline-flex rounded-xl border border-border p-0.5">
                    {(['percent', 'amount'] as const).map((t) => (
                      <button
                        key={t}
                        type="button"
                        onClick={() => setDiscType(t)}
                        aria-pressed={discType === t}
                        className={cn(
                          'rounded-lg px-3 py-1.5 text-caption font-bold',
                          discType === t
                            ? 'bg-primary text-primary-foreground'
                            : 'text-text-secondary',
                        )}
                      >
                        {t === 'percent' ? '%' : '₹'}
                      </button>
                    ))}
                  </div>
                  <Input
                    className="w-20"
                    inputMode="decimal"
                    value={discValue}
                    onChange={(e) => setDiscValue(e.target.value.replace(/[^\d.]/g, ''))}
                    placeholder={discType === 'percent' ? '10' : '50'}
                    aria-label={discType === 'percent' ? 'Discount percent' : 'Discount amount'}
                    aria-invalid={discBad}
                  />
                  {oldDisc > 0 && (
                    <button
                      type="button"
                      onClick={() => setDiscValue('')}
                      className="text-small text-text-muted underline"
                    >
                      Remove
                    </button>
                  )}
                </div>
                <Input
                  value={discReason}
                  maxLength={120}
                  onChange={(e) => setDiscReason(e.target.value)}
                  placeholder="Reason (optional)"
                  aria-label="Discount reason"
                />
                {discBad && (
                  <p className="text-small text-destructive">
                    A percent discount can be up to 100.
                  </p>
                )}
              </section>
            </div>

            <div className="shrink-0 space-y-1.5 border-t border-border pt-2 md:space-y-2 md:pt-3">
              <p className="hidden items-baseline justify-between text-caption text-text-secondary md:flex">
                <span>Items</span>
                <span className="font-bold text-foreground">{money(estimate)}</span>
              </p>
              {discEstimate > 0 && (
                <p className="flex items-baseline justify-between text-caption text-success">
                  <span>Shop discount</span>
                  <span>− {money(discEstimate)}</span>
                </p>
              )}
              <p className="flex items-baseline justify-between text-body font-extrabold text-foreground">
                <span>
                  About <span className="text-small font-medium text-text-muted">· taxes and offers on save</span>
                </span>
                <span>{money(estimate - discEstimate)}</span>
              </p>
              {nothingLeft && (
                <p role="status" className="rounded-lg bg-destructive-soft px-3 py-2 text-caption font-semibold text-destructive">
                  No item is left, so the whole order will be cancelled.
                </p>
              )}
              <div className="flex gap-2">
                <Button variant="outline" size="md" onClick={onClose}>
                  Close
                </Button>
                <Button
                  variant={nothingLeft ? 'danger' : 'success'}
                  size="md"
                  className="flex-1"
                  isLoading={edit.isPending}
                  disabled={!dirty || (!nothingLeft && (phoneBad || discBad))}
                  onClick={save}
                >
                  {nothingLeft ? 'Cancel order' : 'Save changes'}{' '}
                  <kbd className="ml-2 hidden rounded bg-white/25 px-1.5 text-[0.65rem] md:inline">
                    Ctrl+Enter
                  </kbd>
                </Button>
              </div>
            </div>
          </div>
        </div>

        <CancelOrderDialog
          order={order}
          open={cancelAsk}
          busy={setStatus.isPending}
          onClose={() => setCancelAsk(false)}
          onConfirm={(reason) =>
            setStatus.mutate(
              { id: order.id, status: 'cancelled', reason },
              {
                onSuccess: () => {
                  toast.success(`Order #${order.token} cancelled`)
                  setCancelAsk(false)
                  onCancelled?.(order)
                  onClose()
                },
                onError: (err) => toast.error(err instanceof ApiError ? err.reason : MESSAGES.errors.generic),
              },
            )
          }
        />

        <OptionsDialog
          product={picking?.product ?? null}
          quantity={picking?.quantity}
          variant={picking?.variant}
          onClose={() => {
            setPicking(null)
            setTimeout(() => menu.current?.focusSearch(), 0)
          }}
          onAdd={(line) => {
            add(line)
            setPicking(null)
            setTimeout(() => menu.current?.focusSearch(), 0)
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function Stepper({ value, onChange }: { value: number; onChange: (v: number) => void }) {
  return (
    <span className="inline-flex items-center rounded-full border border-border">
      <button
        type="button"
        aria-label={value <= 1 ? 'Remove' : 'Less'}
        onClick={() => onChange(Math.max(0, value - 1))}
        className="grid size-7 place-items-center text-text-secondary"
      >
        {value <= 1 ? (
          <Trash2 className="size-3.5 text-destructive" />
        ) : (
          <Minus className="size-3.5" />
        )}
      </button>
      <span className="w-6 text-center text-caption font-bold tabular-nums">{value}</span>
      <button
        type="button"
        aria-label="More"
        onClick={() => onChange(Math.min(99, value + 1))}
        className="grid size-7 place-items-center text-primary"
      >
        <Plus className="size-3.5" />
      </button>
    </span>
  )
}
