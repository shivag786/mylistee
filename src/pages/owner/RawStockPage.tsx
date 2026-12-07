import { useMemo, useState, type ReactNode } from 'react'
import {
  Boxes,
  ChevronRight,
  ClipboardCheck,
  Pencil,
  Plus,
  Search,
  ShoppingBag,
  Trash2,
  Undo2,
  X,
} from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { formatCurrency, formatRelative } from '@/utils/format'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import {
  RAW_UNITS,
  UNIT_NAMES,
  convertQty,
  movementTitle,
  plateUnit,
  qtyText,
  trimNumber,
  type DishRecipe,
  type EntryType,
  type RawMaterial,
  type RawUnit,
  type RecipeBlock,
  type ReportPeriod,
} from '@/features/rawStock/rawStockService'
import {
  useAddEntry,
  useAddPurchase,
  useDishRecipe,
  useRawMaterials,
  useRawMovements,
  useRawRecipes,
  useRawReport,
  useRemoveMaterial,
  useSaveMaterial,
  useSaveRecipe,
  useUndoEntry,
} from '@/features/rawStock/useRawStock'

type Tab = 'stock' | 'recipes' | 'report'

const TABS: { key: Tab; label: string }[] = [
  { key: 'stock', label: 'Stock' },
  { key: 'recipes', label: 'Recipes' },
  { key: 'report', label: 'Used & cost' },
]

const showError = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)

/** ₹36.60 for plate and unit costs, where whole rupees hide too much. */
const paise = new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', minimumFractionDigits: 0, maximumFractionDigits: 2 })
const rupees = (v: number) => paise.format(v)

/** "" → null, "12.5" → 12.5, "abc" → NaN. */
function parseNum(value: string): number | null {
  const t = value.trim()
  return t === '' ? null : Number(t)
}

/**
 * Raw stock: what the kitchen buys (rice, paneer, oil), what one plate of each
 * dish uses, purchases, wastage and counts, and what was used with its cost.
 * Orders take stock on their own once a dish has a recipe; a sale is never
 * refused for raw stock, so stock can go below zero until the next purchase.
 */
export function RawStockPage() {
  usePageTitle('Raw stock')
  const list = useRawMaterials()
  const [tab, setTab] = useState<Tab>('stock')
  const [form, setForm] = useState<RawMaterial | 'new' | null>(null)
  const [openId, setOpenId] = useState<string | null>(null)
  const [purchaseOpen, setPurchaseOpen] = useState(false)
  const [dishId, setDishId] = useState<string | null>(null)

  if (list.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading raw stock" />
      </div>
    )
  }
  if (list.isError || !list.data) {
    return <ErrorState onRetry={() => void list.refetch()} />
  }

  const materials = list.data.materials
  const open = materials.find((m) => m.id === openId) ?? null

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">Raw stock</h1>
          <p className="text-caption text-text-secondary">
            What your kitchen buys, what one plate of each dish uses, and what it all costs you.
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" leftIcon={<Plus className="size-4" />} onClick={() => setForm('new')}>
            New item
          </Button>
          <Button
            size="sm"
            leftIcon={<ShoppingBag className="size-4" />}
            onClick={() => setPurchaseOpen(true)}
            disabled={materials.length === 0}
          >
            Add purchase
          </Button>
        </div>
      </div>

      <div role="tablist" aria-label="Raw stock views" className="flex gap-2">
        {TABS.map((t) => (
          <button
            key={t.key}
            type="button"
            role="tab"
            aria-selected={tab === t.key}
            onClick={() => setTab(t.key)}
            className={cn(
              'rounded-full border px-4 py-1.5 text-caption font-medium transition-colors',
              tab === t.key
                ? 'border-transparent bg-primary text-primary-foreground'
                : 'border-border text-text-secondary hover:text-foreground',
            )}
          >
            {t.label}
          </button>
        ))}
      </div>

      {tab === 'stock' && (
        <StockTab
          materials={materials}
          summary={list.data.summary}
          onNew={() => setForm('new')}
          onOpen={(m) => setOpenId(m.id)}
        />
      )}
      {tab === 'recipes' && <RecipesTab hasMaterials={materials.length > 0} onOpen={setDishId} onNew={() => setForm('new')} />}
      {tab === 'report' && <ReportTab />}

      {form !== null && (
        <MaterialFormDialog material={form === 'new' ? null : form} onClose={() => setForm(null)} />
      )}
      {open && (
        <MaterialDialog
          material={open}
          onClose={() => setOpenId(null)}
          onEdit={() => {
            setOpenId(null)
            setForm(open)
          }}
        />
      )}
      {purchaseOpen && <PurchaseDialog materials={materials} onClose={() => setPurchaseOpen(false)} />}
      {dishId && <RecipeDialog productId={dishId} materials={materials} onClose={() => setDishId(null)} />}
    </div>
  )
}

/* ------------------------------------------------------------------ stock -- */

function StockTab({
  materials,
  summary,
  onNew,
  onOpen,
}: {
  materials: RawMaterial[]
  summary: { count: number; low: number; stockValue: number }
  onNew: () => void
  onOpen: (m: RawMaterial) => void
}) {
  const [query, setQuery] = useState('')
  const shown = useMemo(() => {
    const q = query.trim().toLowerCase()
    const rows = q ? materials.filter((m) => m.name.toLowerCase().includes(q)) : materials
    // Running low first, then by name.
    return [...rows].sort((a, b) => Number(b.isLow) - Number(a.isLow) || a.name.localeCompare(b.name))
  }, [materials, query])

  if (materials.length === 0) {
    return (
      <Card>
        <EmptyState
          icon={<Boxes className="size-7" />}
          title="Know what your kitchen has"
          description="Add the raw items you buy (rice, paneer, oil), then set what one plate of each dish uses. Every order takes its share on its own."
          actionLabel="Add first item"
          onAction={onNew}
        />
      </Card>
    )
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-3 gap-3">
        <Stat label="Items" value={String(summary.count)} />
        <Stat label="Running low" value={String(summary.low)} warn={summary.low > 0} />
        <Stat label="Stock worth" value={summary.stockValue > 0 ? formatCurrency(summary.stockValue) : '—'} />
      </div>

      <div className="relative">
        <Search className="pointer-events-none absolute left-4 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search items"
          aria-label="Search raw items"
          className="h-11 pl-10"
        />
      </div>

      <Card padding="none" className="divide-y divide-border/60 overflow-hidden">
        {shown.length === 0 && <p className="p-5 text-caption text-text-secondary">No item matches “{query}”.</p>}
        {shown.map((m) => (
          <button
            key={m.id}
            type="button"
            onClick={() => onOpen(m)}
            className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-surface-muted"
          >
            <div className="min-w-0 flex-1">
              <p className="truncate text-body font-semibold text-foreground">{m.name}</p>
              <p className="text-small text-text-secondary">
                {[
                  m.usedIn > 0 ? `In ${m.usedIn} dish${m.usedIn === 1 ? '' : 'es'}` : 'Not in any recipe',
                  m.daysLeft !== null ? (m.daysLeft < 1 ? 'runs out today' : `about ${Math.round(m.daysLeft)} days left`) : null,
                  m.costPerUnit !== null ? `${rupees(m.costPerUnit)} / ${m.unit}` : null,
                ]
                  .filter(Boolean)
                  .join(' · ')}
              </p>
            </div>
            <div className="text-right">
              <p className={cn('text-body font-bold', m.stock < 0 || m.isLow ? 'text-destructive' : 'text-foreground')}>
                {qtyText(m.stock, m.unit)}
              </p>
              {m.isLow && (
                <Badge tone="danger" className="mt-1">
                  {m.stock <= 0 ? 'Out' : 'Low'}
                </Badge>
              )}
            </div>
            <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden />
          </button>
        ))}
      </Card>
    </div>
  )
}

function Stat({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <Card padding="sm">
      <p className="text-small text-text-secondary">{label}</p>
      <p className={cn('text-subtitle font-bold', warn ? 'text-destructive' : 'text-foreground')}>{value}</p>
    </Card>
  )
}

/* ------------------------------------------------------- one item + history -- */

const ENTRY_TEXT: Record<EntryType, { title: string; field: string }> = {
  purchase: { title: 'Bought', field: 'How much you bought' },
  wastage: { title: 'Wasted', field: 'How much was thrown away' },
  count: { title: 'Count', field: 'What you have now' },
}

function MaterialDialog({ material, onClose, onEdit }: { material: RawMaterial; onClose: () => void; onEdit: () => void }) {
  const history = useRawMovements(material.id)
  const undo = useUndoEntry()
  const [entry, setEntry] = useState<EntryType | null>(null)
  const [undoing, setUndoing] = useState<{ id: string; title: string } | null>(null)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{material.name}</DialogTitle>
          <DialogDescription>
            {material.costPerUnit !== null ? `${rupees(material.costPerUnit)} per ${material.unit}` : 'No cost yet'}
            {material.lowStockAt !== null ? ` · alert below ${qtyText(material.lowStockAt, material.unit)}` : ''}
          </DialogDescription>
        </DialogHeader>

        <div className="rounded-2xl bg-surface-muted p-4">
          <p className="text-small text-text-secondary">In stock</p>
          <p className={cn('text-title font-bold', material.stock < 0 || material.isLow ? 'text-destructive' : 'text-foreground')}>
            {qtyText(material.stock, material.unit)}
          </p>
          {material.stock < 0 && (
            <p className="text-small text-text-secondary">
              Orders used more than the app knew you had. Add a purchase or a count to set it right.
            </p>
          )}
        </div>

        {entry ? (
          <EntryForm material={material} type={entry} onDone={() => setEntry(null)} />
        ) : (
          <>
            <div className="grid grid-cols-4 gap-2">
              <ActionButton icon={<ShoppingBag className="size-5" />} label="Bought" onClick={() => setEntry('purchase')} />
              <ActionButton icon={<Trash2 className="size-5" />} label="Wasted" onClick={() => setEntry('wastage')} />
              <ActionButton icon={<ClipboardCheck className="size-5" />} label="Count" onClick={() => setEntry('count')} />
              <ActionButton icon={<Pencil className="size-5" />} label="Edit" onClick={onEdit} />
            </div>

            <div>
              <p className="mb-2 text-small font-semibold uppercase tracking-wide text-text-secondary">History</p>
              {history.isLoading && <Spinner size={20} label="Loading history" />}
              {history.data?.movements.length === 0 && <p className="text-caption text-text-secondary">Nothing yet.</p>}
              <ul className="divide-y divide-border/60">
                {history.data?.movements.map((row) => (
                  <li key={row.id} className="flex items-center gap-3 py-2.5">
                    <div className="min-w-0 flex-1">
                      <p className="text-caption font-medium text-foreground">{movementTitle(row)}</p>
                      <p className="text-small text-text-secondary">
                        {[
                          row.at ? formatRelative(row.at) : null,
                          row.by,
                          row.amount !== null ? formatCurrency(row.amount) : null,
                          `left ${qtyText(row.balanceAfter, row.unit)}`,
                          row.note,
                        ]
                          .filter(Boolean)
                          .join(' · ')}
                      </p>
                    </div>
                    {row.canUndo && (
                      <Button
                        variant="ghost"
                        size="sm"
                        leftIcon={<Undo2 className="size-4" />}
                        onClick={() => setUndoing({ id: row.id, title: movementTitle(row) })}
                      >
                        Undo
                      </Button>
                    )}
                  </li>
                ))}
              </ul>
            </div>
          </>
        )}

        <ConfirmationDialog
          open={undoing !== null}
          onOpenChange={(o) => !o && setUndoing(null)}
          title="Undo this entry?"
          description={undoing?.title}
          confirmLabel="Undo"
          isLoading={undo.isPending}
          onConfirm={() => {
            if (!undoing) return
            undo.mutate(undoing.id, {
              onSuccess: () => toast.success('Entry undone'),
              onError: showError,
              onSettled: () => setUndoing(null),
            })
          }}
        />
      </DialogContent>
    </Dialog>
  )
}

function ActionButton({ icon, label, onClick }: { icon: ReactNode; label: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="flex flex-col items-center gap-1 rounded-2xl border border-border py-3 text-caption font-medium text-foreground transition-colors hover:bg-surface-muted"
    >
      <span className="text-primary">{icon}</span>
      {label}
    </button>
  )
}

function UnitSelect({
  value,
  units,
  onChange,
  label,
}: {
  value: RawUnit
  units: RawUnit[]
  onChange: (u: RawUnit) => void
  label: string
}) {
  return (
    <Select value={value} onValueChange={(v) => onChange(v as RawUnit)} disabled={units.length < 2}>
      <SelectTrigger className="h-11 w-24 shrink-0" aria-label={label}>
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        {units.map((u) => (
          <SelectItem key={u} value={u}>
            {u}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}

function EntryForm({ material, type, onDone }: { material: RawMaterial; type: EntryType; onDone: () => void }) {
  const add = useAddEntry()
  const [unit, setUnit] = useState<RawUnit>(type === 'wastage' ? plateUnit(material.unit) : material.unit)
  const [qty, setQty] = useState('')
  const [amount, setAmount] = useState('')
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const text = ENTRY_TEXT[type]

  const save = () => {
    const q = parseNum(qty)
    const paid = parseNum(amount)
    if (q === null || Number.isNaN(q) || q < 0 || (type !== 'count' && q === 0)) {
      toast.error('Enter how much.')
      return
    }
    if (paid !== null && (Number.isNaN(paid) || paid < 0)) {
      toast.error('Enter the amount paid in rupees.')
      return
    }
    add.mutate(
      {
        id: material.id,
        input: {
          type,
          quantity: q,
          unit,
          amount: type === 'purchase' ? paid : null,
          supplier: type === 'purchase' ? supplier.trim() || null : null,
          note: note.trim() || null,
        },
      },
      {
        onSuccess: (res) => {
          toast.success(res.movement === null ? 'Stock already matched the count' : 'Stock updated')
          onDone()
        },
        onError: showError,
      },
    )
  }

  return (
    <form
      className="space-y-3"
      onSubmit={(e) => {
        e.preventDefault()
        save()
      }}
    >
      <p className="text-body font-semibold text-foreground">
        {text.title} {material.name}
      </p>
      {type === 'count' && (
        <p className="text-caption text-text-secondary">
          The app shows {qtyText(material.stock, material.unit)}. Weigh or count it and enter what you find.
        </p>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="entry-qty">{text.field}</Label>
        <div className="flex gap-2">
          <Input
            id="entry-qty"
            inputMode="decimal"
            autoFocus
            value={qty}
            onChange={(e) => setQty(e.target.value)}
            className="h-11"
          />
          <UnitSelect value={unit} units={material.units} onChange={setUnit} label="Unit" />
        </div>
      </div>
      {type === 'purchase' && (
        <div className="grid gap-3 sm:grid-cols-2">
          <div className="space-y-1.5">
            <Label htmlFor="entry-amount">Total paid (₹)</Label>
            <Input
              id="entry-amount"
              inputMode="decimal"
              placeholder="Optional, for food cost"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label htmlFor="entry-supplier">From (supplier)</Label>
            <Input
              id="entry-supplier"
              maxLength={80}
              placeholder="Optional"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="h-11"
            />
          </div>
        </div>
      )}
      <div className="space-y-1.5">
        <Label htmlFor="entry-note">Note</Label>
        <Input
          id="entry-note"
          maxLength={200}
          placeholder="Optional"
          value={note}
          onChange={(e) => setNote(e.target.value)}
          className="h-11"
        />
      </div>
      <div className="flex justify-end gap-2 pt-1">
        <Button type="button" variant="ghost" size="md" onClick={onDone} disabled={add.isPending}>
          Back
        </Button>
        <Button type="submit" size="md" isLoading={add.isPending}>
          Save
        </Button>
      </div>
    </form>
  )
}

/* ------------------------------------------------------- new / edit item -- */

function MaterialFormDialog({ material, onClose }: { material: RawMaterial | null; onClose: () => void }) {
  const save = useSaveMaterial()
  const remove = useRemoveMaterial()
  const [name, setName] = useState(material?.name ?? '')
  const [unit, setUnit] = useState<RawUnit>(material?.unit ?? 'kg')
  const [opening, setOpening] = useState('')
  const [lowAt, setLowAt] = useState(material?.lowStockAt != null ? trimNumber(material.lowStockAt) : '')
  const [cost, setCost] = useState(material?.costPerUnit != null ? trimNumber(material.costPerUnit) : '')
  const [confirmRemove, setConfirmRemove] = useState(false)

  const submit = () => {
    const low = parseNum(lowAt)
    const perUnit = parseNum(cost)
    const start = parseNum(opening)
    if (!name.trim()) {
      toast.error('Enter a name.')
      return
    }
    if ([low, perUnit, start].some((v) => v !== null && (Number.isNaN(v) || v < 0))) {
      toast.error('Numbers must be 0 or more.')
      return
    }
    save.mutate(
      {
        id: material?.id ?? null,
        input: {
          name: name.trim(),
          unit,
          lowStockAt: low,
          costPerUnit: perUnit,
          ...(material ? {} : { openingStock: start, openingUnit: unit }),
        },
      },
      {
        onSuccess: () => {
          toast.success(material ? 'Item saved' : 'Item added')
          onClose()
        },
        onError: showError,
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{material ? `Edit ${material.name}` : 'New raw item'}</DialogTitle>
          <DialogDescription>Something your kitchen buys and uses in dishes.</DialogDescription>
        </DialogHeader>
        <form
          className="space-y-4"
          onSubmit={(e) => {
            e.preventDefault()
            submit()
          }}
        >
          <div className="space-y-1.5">
            <Label htmlFor="raw-name">Name</Label>
            <Input
              id="raw-name"
              maxLength={80}
              placeholder="e.g. Paneer, Basmati rice, Oil"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="h-11"
            />
          </div>
          <div className="space-y-1.5">
            <Label>Counted in</Label>
            <div className="flex flex-wrap gap-2">
              {RAW_UNITS.map((u) => (
                <button
                  key={u}
                  type="button"
                  aria-pressed={unit === u}
                  onClick={() => setUnit(u)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-caption font-medium transition-colors',
                    unit === u
                      ? 'border-transparent bg-primary text-primary-foreground'
                      : 'border-border text-text-secondary hover:text-foreground',
                  )}
                >
                  {UNIT_NAMES[u]}
                </button>
              ))}
            </div>
            {material && <p className="text-small text-text-secondary">The unit can't change once the item has stock or recipes.</p>}
          </div>
          {!material && (
            <NumberField id="raw-opening" label={`How much you have now (${unit})`} value={opening} onChange={setOpening} />
          )}
          <div className="grid gap-3 sm:grid-cols-2">
            <NumberField id="raw-low" label={`Alert me below (${unit})`} value={lowAt} onChange={setLowAt} />
            <NumberField id="raw-cost" label={`Cost (₹ per ${unit})`} value={cost} onChange={setCost} />
          </div>
          <p className="text-small text-text-secondary">Cost updates on its own from your purchases.</p>
          <div className="flex items-center justify-between gap-2 pt-1">
            {material ? (
              <Button
                type="button"
                variant="ghost"
                size="md"
                className="text-destructive"
                leftIcon={<Trash2 className="size-4" />}
                onClick={() => setConfirmRemove(true)}
              >
                Remove
              </Button>
            ) : (
              <span />
            )}
            <div className="flex gap-2">
              <Button type="button" variant="ghost" size="md" onClick={onClose} disabled={save.isPending}>
                Cancel
              </Button>
              <Button type="submit" size="md" isLoading={save.isPending}>
                Save
              </Button>
            </div>
          </div>
        </form>
        {material && (
          <ConfirmationDialog
            open={confirmRemove}
            onOpenChange={setConfirmRemove}
            title={`Remove ${material.name}?`}
            description="It comes out of every dish recipe and its history is deleted. Orders already placed are not changed."
            confirmLabel="Remove"
            destructive
            isLoading={remove.isPending}
            onConfirm={() =>
              remove.mutate(material.id, {
                onSuccess: () => {
                  toast.success('Item removed')
                  onClose()
                },
                onError: showError,
                onSettled: () => setConfirmRemove(false),
              })
            }
          />
        )}
      </DialogContent>
    </Dialog>
  )
}

function NumberField({
  id,
  label,
  value,
  onChange,
}: {
  id: string
  label: string
  value: string
  onChange: (v: string) => void
}) {
  return (
    <div className="space-y-1.5">
      <Label htmlFor={id}>{label}</Label>
      <Input
        id={id}
        inputMode="decimal"
        placeholder="Optional"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        className="h-11"
      />
    </div>
  )
}

/* --------------------------------------------------------------- purchase -- */

interface PurchaseLine {
  material: RawMaterial
  qty: string
  unit: RawUnit
  amount: string
}

function PurchaseDialog({ materials, onClose }: { materials: RawMaterial[]; onClose: () => void }) {
  const add = useAddPurchase()
  const [supplier, setSupplier] = useState('')
  const [note, setNote] = useState('')
  const [lines, setLines] = useState<PurchaseLine[]>([])
  const left = materials.filter((m) => !lines.some((l) => l.material.id === m.id))
  const total = lines.reduce((sum, l) => sum + (Number(l.amount) || 0), 0)

  const update = (i: number, patch: Partial<PurchaseLine>) =>
    setLines((all) => all.map((l, j) => (j === i ? { ...l, ...patch } : l)))

  const submit = () => {
    if (lines.length === 0) {
      toast.error('Add the items on this bill.')
      return
    }
    const items = []
    for (const l of lines) {
      const q = parseNum(l.qty)
      const paid = parseNum(l.amount)
      if (q === null || Number.isNaN(q) || q <= 0) {
        toast.error(`Enter how much ${l.material.name} you bought.`)
        return
      }
      if (paid !== null && (Number.isNaN(paid) || paid < 0)) {
        toast.error(`Enter what you paid for ${l.material.name} in rupees.`)
        return
      }
      items.push({ materialId: l.material.id, quantity: q, unit: l.unit, amount: paid })
    }
    add.mutate(
      { supplier: supplier.trim() || null, note: note.trim() || null, items },
      {
        onSuccess: (res) => {
          toast.success(res.total > 0 ? `Purchase saved · ${formatCurrency(res.total)}` : 'Purchase saved')
          onClose()
        },
        onError: showError,
      },
    )
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Add purchase</DialogTitle>
          <DialogDescription>
            Enter one bill from your supplier: every item on it, how much, and what you paid.
          </DialogDescription>
        </DialogHeader>
        <div className="space-y-4">
          <div className="space-y-1.5">
            <Label htmlFor="buy-supplier">Bought from</Label>
            <Input
              id="buy-supplier"
              maxLength={80}
              placeholder="Optional, e.g. Sharma Dairy"
              value={supplier}
              onChange={(e) => setSupplier(e.target.value)}
              className="h-11"
            />
          </div>

          {lines.map((l, i) => (
            <div key={l.material.id} className="space-y-2 rounded-2xl border border-border p-3">
              <div className="flex items-center justify-between gap-2">
                <p className="text-body font-semibold text-foreground">{l.material.name}</p>
                <button
                  type="button"
                  aria-label={`Remove ${l.material.name}`}
                  onClick={() => setLines((all) => all.filter((_, j) => j !== i))}
                  className="rounded-full p-1 text-text-muted hover:bg-surface-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
              <div className="flex flex-wrap gap-2">
                <Input
                  inputMode="decimal"
                  placeholder="How much"
                  aria-label={`How much ${l.material.name}`}
                  value={l.qty}
                  onChange={(e) => update(i, { qty: e.target.value })}
                  className="h-11 min-w-0 flex-1"
                />
                <UnitSelect value={l.unit} units={l.material.units} onChange={(u) => update(i, { unit: u })} label="Unit" />
                <Input
                  inputMode="decimal"
                  placeholder="₹ paid"
                  aria-label={`Paid for ${l.material.name}`}
                  value={l.amount}
                  onChange={(e) => update(i, { amount: e.target.value })}
                  className="h-11 w-28"
                />
              </div>
            </div>
          ))}

          {left.length > 0 && (
            <Select
              value=""
              onValueChange={(id) => {
                const m = materials.find((x) => x.id === id)
                if (m) setLines((all) => [...all, { material: m, qty: '', unit: m.unit, amount: '' }])
              }}
            >
              <SelectTrigger className="h-11 w-full" aria-label="Add an item to this bill">
                <SelectValue placeholder="+ Add an item" />
              </SelectTrigger>
              <SelectContent>
                {left.map((m) => (
                  <SelectItem key={m.id} value={m.id}>
                    {m.name} · in stock {qtyText(m.stock, m.unit)}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="buy-note">Note</Label>
            <Input
              id="buy-note"
              maxLength={200}
              placeholder="Optional, e.g. bill number"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="h-11"
            />
          </div>

          <div className="flex items-center justify-between gap-2 border-t border-border pt-3">
            <p className="text-body font-semibold text-foreground">
              {total > 0 ? `Total ${formatCurrency(total)}` : `${lines.length} item${lines.length === 1 ? '' : 's'}`}
            </p>
            <div className="flex gap-2">
              <Button variant="ghost" size="md" onClick={onClose} disabled={add.isPending}>
                Cancel
              </Button>
              <Button size="md" onClick={submit} isLoading={add.isPending} disabled={lines.length === 0}>
                Save purchase
              </Button>
            </div>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}

/* ---------------------------------------------------------------- recipes -- */

/** Food cost as a share of the price: green under 35%, amber to 45%, red above. */
function CostBadge({ percent }: { percent: number | null }) {
  if (percent === null) return null
  const tone = percent < 35 ? 'success' : percent <= 45 ? 'warning' : 'danger'
  return (
    <Badge tone={tone} size="md">
      {trimNumber(percent)}%
    </Badge>
  )
}

function RecipesTab({ hasMaterials, onOpen, onNew }: { hasMaterials: boolean; onOpen: (id: string) => void; onNew: () => void }) {
  const dishes = useRawRecipes()

  if (dishes.isLoading) return <Spinner size={24} label="Loading dishes" />
  if (dishes.isError || !dishes.data) return <ErrorState onRetry={() => void dishes.refetch()} />
  if (!hasMaterials) {
    return (
      <Card>
        <EmptyState
          icon={<Boxes className="size-7" />}
          title="Add raw items first"
          description="A recipe says how much of each raw item one plate uses, so add the items you buy first."
          actionLabel="Add first item"
          onAction={onNew}
        />
      </Card>
    )
  }
  if (dishes.data.length === 0) {
    return <EmptyState title="No dishes yet" description="Add dishes on the Products page, then set their recipes here." />
  }

  const withRecipe = dishes.data.filter((d) => d.items > 0 || d.sizesWithRecipe > 0).length

  return (
    <div className="space-y-3">
      <p className="text-caption text-text-secondary">
        {withRecipe} of {dishes.data.length} dishes have a recipe. Click a dish to set what one plate uses. Food cost
        under 35% of the price is healthy.
      </p>
      <Card padding="none" className="divide-y divide-border/60 overflow-hidden">
        {dishes.data.map((d) => {
          const set = d.items > 0 || d.sizesWithRecipe > 0
          return (
            <button
              key={d.id}
              type="button"
              onClick={() => onOpen(d.id)}
              className="flex w-full items-center gap-3 px-5 py-3.5 text-left transition-colors hover:bg-surface-muted"
            >
              <div className="min-w-0 flex-1">
                <p className="truncate text-body font-semibold text-foreground">{d.name}</p>
                <p className="text-small text-text-secondary">
                  {[
                    d.category,
                    formatCurrency(d.price),
                    set
                      ? `${d.items} raw item${d.items === 1 ? '' : 's'}`
                      : 'No recipe yet',
                    d.sizes > 0
                      ? d.sizesWithRecipe > 0
                        ? `${d.sizesWithRecipe} of ${d.sizes} sizes have their own`
                        : `${d.sizes} sizes`
                      : null,
                  ]
                    .filter(Boolean)
                    .join(' · ')}
                </p>
              </div>
              {d.cost !== null && <span className="text-caption font-semibold text-foreground">{rupees(d.cost)}</span>}
              <CostBadge percent={d.costPercent} />
              <ChevronRight className="size-4 shrink-0 text-text-muted" aria-hidden />
            </button>
          )
        })}
      </Card>
    </div>
  )
}

interface DraftLine {
  materialId: string
  name: string
  units: RawUnit[]
  unit: RawUnit
  qty: string
}

const blockKey = (b: { variantId: string | null }) => b.variantId ?? 'base'

/** Server lines → editable lines, in grams/ml for kg/litre items. */
function draftOf(block: RecipeBlock): DraftLine[] {
  return block.lines.map((l) => {
    const unit = l.units.includes(plateUnit(l.unit)) ? plateUnit(l.unit) : l.unit
    return { materialId: l.materialId, name: l.name, units: l.units, unit, qty: trimNumber(convertQty(l.quantity, l.unit, unit)) }
  })
}

function RecipeDialog({ productId, materials, onClose }: { productId: string; materials: RawMaterial[]; onClose: () => void }) {
  const dish = useDishRecipe(productId)

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        {dish.data ? (
          <RecipeEditor recipe={dish.data} materials={materials} onClose={onClose} />
        ) : (
          <>
            <DialogHeader>
              <DialogTitle>Recipe</DialogTitle>
              <DialogDescription>What one plate uses.</DialogDescription>
            </DialogHeader>
            {dish.isError ? <ErrorState onRetry={() => void dish.refetch()} /> : <Spinner size={24} label="Loading recipe" />}
          </>
        )}
      </DialogContent>
    </Dialog>
  )
}

function RecipeEditor({ recipe, materials, onClose }: { recipe: DishRecipe; materials: RawMaterial[]; onClose: () => void }) {
  const save = useSaveRecipe()
  const blocks = [recipe.recipe, ...recipe.sizes]
  const [selected, setSelected] = useState<string>('base')
  const [drafts, setDrafts] = useState<Record<string, DraftLine[]>>(() =>
    Object.fromEntries(blocks.map((b) => [blockKey(b), draftOf(b)])),
  )
  const block = blocks.find((b) => blockKey(b) === selected) ?? recipe.recipe
  const lines = drafts[selected] ?? []
  const byId = useMemo(() => new Map(materials.map((m) => [m.id, m])), [materials])
  const left = materials.filter((m) => !lines.some((l) => l.materialId === m.id))

  const setLines = (next: DraftLine[]) => setDrafts((all) => ({ ...all, [selected]: next }))

  // Cost of one plate, live: only when every item has a cost.
  const cost = ((): number | null => {
    if (lines.length === 0) return null
    let sum = 0
    for (const l of lines) {
      const m = byId.get(l.materialId)
      const q = parseNum(l.qty)
      if (!m || m.costPerUnit === null || q === null || !Number.isFinite(q)) return null
      sum += convertQty(q, l.unit, m.unit) * m.costPerUnit
    }
    return Math.round(sum * 100) / 100
  })()
  const percent = cost !== null && block.price > 0 ? Math.round((cost / block.price) * 1000) / 10 : null

  const submit = () => {
    const out = []
    for (const l of lines) {
      const q = parseNum(l.qty)
      if (q === null || Number.isNaN(q) || q <= 0) {
        toast.error(`Enter how much ${l.name} one plate uses.`)
        return
      }
      out.push({ materialId: l.materialId, quantity: q, unit: l.unit })
    }
    save.mutate(
      { productId: recipe.product.id, input: { variantId: block.variantId, lines: out } },
      {
        onSuccess: (fresh) => {
          const saved = [fresh.recipe, ...fresh.sizes].find((b) => blockKey(b) === selected)
          if (saved) setDrafts((all) => ({ ...all, [selected]: draftOf(saved) }))
          toast.success(out.length === 0 ? 'Recipe cleared' : 'Recipe saved')
        },
        onError: showError,
      },
    )
  }

  return (
    <>
      <DialogHeader>
        <DialogTitle>{recipe.product.name}</DialogTitle>
        <DialogDescription>What one plate uses. Every order of this dish takes it from raw stock.</DialogDescription>
      </DialogHeader>

      {recipe.sizes.length > 0 && (
        <div className="space-y-2">
          <div className="flex flex-wrap gap-2">
            {blocks.map((b) => {
              const key = blockKey(b)
              const has = (drafts[key] ?? []).length > 0
              return (
                <button
                  key={key}
                  type="button"
                  aria-pressed={selected === key}
                  onClick={() => setSelected(key)}
                  className={cn(
                    'rounded-full border px-3 py-1 text-caption font-medium transition-colors',
                    selected === key
                      ? 'border-transparent bg-primary text-primary-foreground'
                      : 'border-border text-text-secondary hover:text-foreground',
                  )}
                >
                  {b.label}
                  {has && key !== 'base' ? ' ✓' : ''}
                </button>
              )
            })}
          </div>
          <p className="text-small text-text-secondary">
            {block.variantId === null
              ? 'Used for every size that has no recipe of its own.'
              : lines.length === 0
                ? `${block.label} uses the "All sizes" recipe until you set one here.`
                : `${block.label} uses this recipe instead of "All sizes".`}
          </p>
        </div>
      )}

      <div className="space-y-2">
        {lines.length === 0 && <p className="text-caption text-text-secondary">No raw items yet. Add what one plate uses.</p>}
        {lines.map((l, i) => {
          const m = byId.get(l.materialId)
          const q = Number(l.qty)
          const lineCost =
            m && m.costPerUnit !== null && l.qty.trim() !== '' && Number.isFinite(q)
              ? convertQty(q, l.unit, m.unit) * m.costPerUnit
              : null
          return (
            <div key={l.materialId} className="flex items-center gap-2">
              <p className="min-w-0 flex-1 truncate text-body font-medium text-foreground">{l.name}</p>
              <Input
                inputMode="decimal"
                aria-label={`How much ${l.name}`}
                value={l.qty}
                onChange={(e) => setLines(lines.map((x, j) => (j === i ? { ...x, qty: e.target.value } : x)))}
                className="h-11 w-24"
              />
              <UnitSelect
                value={l.unit}
                units={l.units}
                onChange={(u) => setLines(lines.map((x, j) => (j === i ? { ...x, unit: u } : x)))}
                label={`Unit for ${l.name}`}
              />
              <span className="w-16 text-right text-small text-text-secondary">
                {lineCost !== null ? rupees(Math.round(lineCost * 100) / 100) : ''}
              </span>
              <button
                type="button"
                aria-label={`Remove ${l.name}`}
                onClick={() => setLines(lines.filter((_, j) => j !== i))}
                className="rounded-full p-1 text-text-muted hover:bg-surface-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>
          )
        })}

        {left.length > 0 && (
          <Select
            value=""
            onValueChange={(id) => {
              const m = byId.get(id)
              if (!m) return
              const unit = m.units.includes(plateUnit(m.unit)) ? plateUnit(m.unit) : m.unit
              setLines([...lines, { materialId: m.id, name: m.name, units: m.units, unit, qty: '' }])
            }}
          >
            <SelectTrigger className="h-11 w-full" aria-label="Add a raw item">
              <SelectValue placeholder="+ Add raw item" />
            </SelectTrigger>
            <SelectContent>
              {left.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.name}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        )}
      </div>

      <div className="flex items-center justify-between gap-3 rounded-2xl bg-surface-muted p-4">
        <div>
          <p className="text-small text-text-secondary">Cost of one plate</p>
          <p className="text-subtitle font-bold text-foreground">
            {cost !== null ? rupees(cost) : '—'}
            <span className="ml-2 text-caption font-normal text-text-secondary">of {formatCurrency(block.price)}</span>
          </p>
          {cost === null && lines.length > 0 && (
            <p className="text-small text-text-secondary">
              {lines.some((l) => l.qty.trim() === '')
                ? 'Enter how much of each item one plate uses.'
                : 'Add a cost to every item to see this.'}
            </p>
          )}
        </div>
        <CostBadge percent={percent} />
      </div>

      <div className="flex justify-end gap-2">
        <Button variant="ghost" size="md" onClick={onClose} disabled={save.isPending}>
          Close
        </Button>
        <Button size="md" onClick={submit} isLoading={save.isPending}>
          Save recipe
        </Button>
      </div>
    </>
  )
}

/* ----------------------------------------------------------------- report -- */

const PERIODS: { key: ReportPeriod; label: string }[] = [
  { key: 'today', label: 'Today' },
  { key: 'yesterday', label: 'Yesterday' },
  { key: '7d', label: '7 days' },
  { key: '30d', label: '30 days' },
  { key: 'month', label: 'This month' },
]

function ReportTab() {
  const [period, setPeriod] = useState<ReportPeriod>('today')
  const report = useRawReport(period)
  const r = report.data
  const food = r?.totals.foodCostPercent ?? null

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap gap-2">
        {PERIODS.map((p) => (
          <button
            key={p.key}
            type="button"
            aria-pressed={period === p.key}
            onClick={() => setPeriod(p.key)}
            className={cn(
              'rounded-full border px-3 py-1 text-caption font-medium transition-colors',
              period === p.key
                ? 'border-transparent bg-primary text-primary-foreground'
                : 'border-border text-text-secondary hover:text-foreground',
            )}
          >
            {p.label}
          </button>
        ))}
      </div>

      {report.isError && <ErrorState onRetry={() => void report.refetch()} />}
      {!r && !report.isError && <Spinner size={24} label="Loading report" />}
      {r && (
        <>
          <Card>
            <p className="text-small text-text-secondary">Food cost</p>
            <p className="text-title font-bold text-foreground">{food !== null ? `${trimNumber(food)}% of sales` : '—'}</p>
            <p className="mt-1 text-caption text-text-secondary">
              {food !== null
                ? `Raw items worth ${formatCurrency(r.totals.usedCost)} went into ${formatCurrency(r.totals.sales)} of sales (before GST). Most restaurants aim for 28–35%.`
                : r.totals.usedCost > 0
                  ? 'No paid sales in this period yet. Food cost shows once orders are paid.'
                  : 'Set recipes and item costs to see what your food costs you.'}
            </p>
            <div className="mt-4 grid grid-cols-3 gap-3 border-t border-border pt-4">
              <ReportFigure label="Used in dishes" value={formatCurrency(r.totals.usedCost)} />
              <ReportFigure label="Wasted" value={formatCurrency(r.totals.wastedCost)} warn={r.totals.wastedCost > 0} />
              <ReportFigure label="Bought" value={formatCurrency(r.totals.purchased)} />
            </div>
          </Card>

          {r.rows.length === 0 ? (
            <p className="text-caption text-text-secondary">Nothing used, bought or wasted in this period.</p>
          ) : (
            <Card padding="none" className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-left text-caption">
                <thead className="border-b border-border text-small text-text-secondary">
                  <tr>
                    <th className="px-5 py-3 font-medium">Item</th>
                    <th className="px-3 py-3 font-medium">Used</th>
                    <th className="px-3 py-3 font-medium">Wasted</th>
                    <th className="px-3 py-3 font-medium">Bought</th>
                    <th className="px-3 py-3 font-medium">Count</th>
                    <th className="px-5 py-3 text-right font-medium">Used cost</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/60">
                  {r.rows.map((row) => (
                    <tr key={row.id}>
                      <td className="px-5 py-3 font-semibold text-foreground">{row.name}</td>
                      <td className="px-3 py-3">{qtyText(row.used, row.unit)}</td>
                      <td className={cn('px-3 py-3', row.wasted > 0 && 'text-destructive')}>
                        {row.wasted !== 0 ? qtyText(row.wasted, row.unit) : '—'}
                      </td>
                      <td className="px-3 py-3">{row.purchased !== 0 ? qtyText(row.purchased, row.unit) : '—'}</td>
                      <td className="px-3 py-3">
                        {row.adjusted !== 0 ? `${row.adjusted > 0 ? '+' : ''}${qtyText(row.adjusted, row.unit)}` : '—'}
                      </td>
                      <td className="px-5 py-3 text-right font-semibold">
                        {row.usedCost !== null ? formatCurrency(row.usedCost) : '—'}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </Card>
          )}
        </>
      )}
    </div>
  )
}

function ReportFigure({ label, value, warn = false }: { label: string; value: string; warn?: boolean }) {
  return (
    <div>
      <p className="text-small text-text-secondary">{label}</p>
      <p className={cn('text-body font-bold', warn ? 'text-destructive' : 'text-foreground')}>{value}</p>
    </div>
  )
}
