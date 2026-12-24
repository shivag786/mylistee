/**
 * Dining tables: add, edit, QR. A table can stand in a place (Cafe, Rooftop…).
 * A place is added once and then picked; a table without one is under "Other",
 * the same way the Orders page groups them.
 */
import { useEffect, useRef, useState } from 'react'
import { Download, Info, Link2, Pencil, Plus, QrCode as QrIcon, Trash2, X } from 'lucide-react'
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
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { AREA_KINDS } from '@/features/booking/bookingTypes'
import { YourTableCard } from '@/features/orders/CheckoutChoices'
import { TableArt } from '@/features/orders/TableArt'
import {
  useCreateTable,
  useCreateTableArea,
  useDeleteTable,
  useDeleteTableArea,
  useTableAreas,
  useUpdateTable,
} from '@/features/owner/hooks/useServiceSettings'
import type {
  OwnerTable,
  TableArea,
  TableAreaInput,
} from '@/features/owner/services/serviceSettingsService'
import { generateQrDataUrl, downloadDataUrl } from '@/utils/qr'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import { ChoiceChips } from './ChoiceChips'
import { CustomerPreview, WithPreview } from './CustomerPreview'

const OTHER = 'other'
const NEW = 'new:'
/** Tables of one place drawn in the preview. */
const PREVIEW_TABLES = 5

interface TableDraft {
  label: string
  capacity: string
  /** An area's id, "new:Rooftop" for one saved along with the table, or "other". */
  place: string
  active: boolean
}

const showError = (err: unknown) =>
  toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)

/** "T4" → "T5", so a row of tables is added quickly. */
function nextLabel(label: string | undefined): string {
  const m = label?.match(/^(.*?)(\d+)$/)
  return m ? `${m[1]}${Number(m[2]) + 1}` : label ? '' : 'T1'
}

function placeName(place: string, areas: TableArea[]): string {
  if (place.startsWith(NEW)) return place.slice(NEW.length)
  return areas.find((a) => a.id === place)?.name ?? 'Other'
}

function newPlace(place: string): TableAreaInput {
  const name = place.slice(NEW.length)
  return { name, kind: AREA_KINDS.find((k) => k.short === name)?.value ?? 'indoor' }
}

const seatsOf = (draft: TableDraft) =>
  draft.capacity ? Math.min(100, Math.max(1, Number(draft.capacity))) : null

export function TablesSection({
  step,
  dineInEnabled,
  tables,
  adding,
  onAddingChange,
}: {
  step: number
  dineInEnabled: boolean
  tables: OwnerTable[]
  /** The add form is open. */
  adding: boolean
  onAddingChange: (open: boolean) => void
}) {
  const areasQuery = useTableAreas()
  const areas = areasQuery.data ?? []
  const create = useCreateTable()
  const createArea = useCreateTableArea()
  const updateTable = useUpdateTable()
  const del = useDeleteTable()
  const delArea = useDeleteTableArea()

  const [draft, setDraft] = useState<TableDraft>(() => ({
    label: nextLabel(tables.at(-1)?.label),
    capacity: '',
    place: OTHER,
    active: true,
  }))
  const [editing, setEditing] = useState<{ table: OwnerTable; draft: TableDraft } | null>(null)
  const [qrTable, setQrTable] = useState<OwnerTable | null>(null)
  const [deleting, setDeleting] = useState<OwnerTable | null>(null)
  const busy = create.isPending || updateTable.isPending || createArea.isPending

  // Opened from "Add table" on the Orders page: bring the form on screen.
  const formRef = useRef<HTMLFormElement>(null)
  useEffect(() => {
    if (adding) formRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' })
  }, [adding])

  /** The area to save the table with; a new place is added first. */
  async function areaIdFor(place: string): Promise<string | null> {
    if (place === OTHER) return null
    return place.startsWith(NEW) ? (await createArea.mutateAsync(newPlace(place))).id : place
  }

  async function add() {
    const label = draft.label.trim()
    if (!label) return
    try {
      const areaId = await areaIdFor(draft.place)
      await create.mutateAsync({ label, capacity: seatsOf(draft), areaId })
      toast.success(`${label} added`)
      // Ready for the next table in the same place.
      setDraft({ ...draft, label: nextLabel(label), place: areaId ?? OTHER })
    } catch (err) {
      showError(err)
    }
  }

  async function saveEdit() {
    if (!editing) return
    const { table, draft: d } = editing
    try {
      const areaId = await areaIdFor(d.place)
      await updateTable.mutateAsync({
        id: table.id,
        input: {
          label: d.label.trim(),
          capacity: seatsOf(d),
          status: d.active ? 'active' : 'inactive',
          areaId,
        },
      })
      toast.success('Table updated')
      setEditing(null)
    } catch (err) {
      showError(err)
    }
  }

  const groups = [
    ...areas.map((a) => ({ id: a.id as string | null, name: a.name })),
    { id: null, name: 'Other' },
  ]
    .map((g) => ({ ...g, tables: tables.filter((t) => t.areaId === g.id) }))
    .filter((g) => g.tables.length > 0)
  const emptyAreas = areas.filter((a) => a.tables === 0)

  return (
    <Card className="space-y-4" padding="lg">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="text-body-lg font-semibold text-foreground">{step}. Your tables</h2>
          <p className="text-caption text-text-secondary">
            Each table gets a QR. Customers scan it to order straight to that table.
          </p>
        </div>
        {!adding && (
          <Button
            size="sm"
            className="shrink-0"
            leftIcon={<Plus className="size-4" />}
            onClick={() => onAddingChange(true)}
          >
            Add table
          </Button>
        )}
      </div>

      {!dineInEnabled && (
        <p className="flex items-start gap-2 rounded-xl bg-info-soft p-3 text-caption text-info">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden />
          <span>
            Turn on <strong>Dine-in</strong> below for these tables to appear at checkout. You can
            still set them up now.
          </span>
        </p>
      )}

      {adding && (
        <WithPreview preview={<TablePreview draft={draft} areas={areas} tables={tables} />}>
          <form
            ref={formRef}
            onSubmit={(e) => {
              e.preventDefault()
              void add()
            }}
            className="scroll-my-20 space-y-4 rounded-2xl border-2 border-primary/40 p-4"
          >
            <TableFields draft={draft} onChange={setDraft} areas={areas} />
            <div className="flex justify-end gap-2">
              <Button
                type="button"
                variant="ghost"
                onClick={() => onAddingChange(false)}
                disabled={busy}
              >
                Close
              </Button>
              <Button
                type="submit"
                isLoading={busy}
                disabled={!draft.label.trim()}
                leftIcon={<Plus className="size-4" />}
              >
                Add table
              </Button>
            </div>
          </form>
        </WithPreview>
      )}

      {groups.map((g) => (
        <section key={g.id ?? OTHER} className="space-y-2">
          {/* Same headings as the Orders page: only when there is more than one place. */}
          {(groups.length > 1 || g.id !== null) && (
            <h3 className="text-caption font-extrabold uppercase tracking-wide text-primary">
              {g.name} <span className="text-text-muted">· {g.tables.length}</span>
            </h3>
          )}
          <Stagger className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
            {g.tables.map((t) => (
              <StaggerItem key={t.id}>
                <div className="flex items-center justify-between gap-3 rounded-xl border border-border bg-surface p-3">
                  <div className="min-w-0">
                    <p className="flex items-center gap-2 text-body font-medium text-foreground">
                      <span className="truncate">{t.label}</span>
                      {t.status === 'inactive' && <Badge tone="neutral">Off</Badge>}
                    </p>
                    <p className="text-caption text-text-muted">
                      {t.capacity ? `${t.capacity} seats · ` : ''}
                      {t.scanCount} scans
                    </p>
                  </div>
                  <div className="flex shrink-0 items-center">
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Show QR of ${t.label}`}
                      onClick={() => setQrTable(t)}
                    >
                      <QrIcon className="size-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Edit ${t.label}`}
                      onClick={() =>
                        setEditing({
                          table: t,
                          draft: {
                            label: t.label,
                            capacity: t.capacity ? String(t.capacity) : '',
                            place: t.areaId ?? OTHER,
                            active: t.status === 'active',
                          },
                        })
                      }
                    >
                      <Pencil className="size-4" />
                    </Button>
                    <Button
                      size="sm"
                      variant="ghost"
                      aria-label={`Delete ${t.label}`}
                      onClick={() => setDeleting(t)}
                    >
                      <Trash2 className="size-4 text-destructive" />
                    </Button>
                  </div>
                </div>
              </StaggerItem>
            ))}
          </Stagger>
        </section>
      ))}

      {emptyAreas.length > 0 && (
        <div className="flex flex-wrap items-center gap-1.5 text-caption text-text-secondary">
          Places without tables:
          {emptyAreas.map((a) => (
            <span
              key={a.id}
              className="inline-flex items-center gap-1 rounded-full bg-surface-muted px-2.5 py-1 font-medium"
            >
              {a.name}
              <button
                type="button"
                aria-label={`Remove ${a.name}`}
                disabled={delArea.isPending}
                onClick={() =>
                  delArea.mutate(a.id, {
                    onSuccess: () => {
                      if (draft.place === a.id) setDraft({ ...draft, place: OTHER })
                      toast.success(`${a.name} removed`)
                    },
                    onError: showError,
                  })
                }
              >
                <X className="size-3.5" aria-hidden />
              </button>
            </span>
          ))}
        </div>
      )}

      <Dialog open={editing !== null} onOpenChange={(o) => !o && setEditing(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Edit table</DialogTitle>
            <DialogDescription>Its QR stays the same.</DialogDescription>
          </DialogHeader>
          {editing && (
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void saveEdit()
              }}
              className="space-y-4"
            >
              <TableFields
                draft={editing.draft}
                onChange={(d) => setEditing({ ...editing, draft: d })}
                areas={areas}
              />
              <label className="flex items-center justify-between gap-4 rounded-xl bg-surface-muted p-3">
                <span className="text-caption font-medium text-foreground">Active</span>
                <Switch
                  checked={editing.draft.active}
                  onCheckedChange={(v) =>
                    setEditing({ ...editing, draft: { ...editing.draft, active: v } })
                  }
                />
              </label>
              <div className="flex justify-end gap-2">
                <Button
                  type="button"
                  variant="ghost"
                  onClick={() => setEditing(null)}
                  disabled={busy}
                >
                  Cancel
                </Button>
                <Button type="submit" isLoading={busy} disabled={!editing.draft.label.trim()}>
                  Save
                </Button>
              </div>
            </form>
          )}
        </DialogContent>
      </Dialog>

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
            onError: showError,
          })
          setDeleting(null)
        }}
      />
    </Card>
  )
}

function TableFields({
  draft,
  onChange,
  areas,
}: {
  draft: TableDraft
  onChange: (next: TableDraft) => void
  areas: TableArea[]
}) {
  const [typing, setTyping] = useState(false)
  const [typed, setTyped] = useState('')

  // The shop's own places first, then ready names it has not used yet.
  const has = (name: string) => areas.some((a) => a.name.toLowerCase() === name.toLowerCase())
  const custom = draft.place.startsWith(NEW) ? draft.place.slice(NEW.length) : null
  const ready = AREA_KINDS.map((k) => k.short).filter((name) => !has(name))
  const options = [
    ...areas.map((a) => ({ id: a.id, name: a.name })),
    ...ready.map((name) => ({ id: NEW + name, name })),
    ...(custom && !ready.includes(custom) ? [{ id: draft.place, name: custom }] : []),
    { id: OTHER, name: 'Other' },
  ]

  function applyTyped() {
    const name = typed.trim().replace(/\s+/g, ' ')
    if (!name) return
    const same = options.find((o) => o.name.toLowerCase() === name.toLowerCase())
    onChange({ ...draft, place: same?.id ?? NEW + name })
    setTyping(false)
    setTyped('')
  }

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-2 gap-3">
        <label className="space-y-1">
          <span className="text-caption font-medium text-foreground">Table name</span>
          <Input
            value={draft.label}
            onChange={(e) => onChange({ ...draft, label: e.target.value })}
            placeholder="T5"
            maxLength={40}
          />
        </label>
        <label className="space-y-1">
          <span className="text-caption font-medium text-foreground">Seats (optional)</span>
          <Input
            inputMode="numeric"
            value={draft.capacity}
            onChange={(e) =>
              onChange({ ...draft, capacity: e.target.value.replace(/\D/g, '').slice(0, 3) })
            }
            placeholder="4"
          />
        </label>
      </div>
      <div className="space-y-1.5">
        <p className="text-caption font-medium text-foreground">
          Place <span className="font-normal text-text-secondary">(optional)</span>
        </p>
        <ChoiceChips
          options={options}
          value={draft.place}
          onChange={(place) => onChange({ ...draft, place })}
          searchPlaceholder="Search places"
          trailing={
            !typing && (
              <button
                type="button"
                onClick={() => setTyping(true)}
                className="inline-flex items-center gap-1 rounded-full border border-dashed border-border px-3.5 py-2 text-caption font-semibold text-primary hover:border-primary"
              >
                <Plus className="size-3.5" aria-hidden /> New place
              </button>
            )
          }
        />
        {typing && (
          <div className="flex gap-2">
            <Input
              autoFocus
              value={typed}
              onChange={(e) => setTyped(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault()
                  applyTyped()
                }
              }}
              aria-label="New place name"
              placeholder="First floor"
              maxLength={60}
            />
            <Button type="button" variant="outline" onClick={applyTyped} disabled={!typed.trim()}>
              Use
            </Button>
          </div>
        )}
        <p className="text-small text-text-muted">
          Add a place once, then just pick it. If you skip it, the table shows under “Other”.
        </p>
      </div>
    </div>
  )
}

/** The table being added: in its place on the Orders page, and for the customer who scans it. */
function TablePreview({
  draft,
  areas,
  tables,
}: {
  draft: TableDraft
  areas: TableArea[]
  tables: OwnerTable[]
}) {
  const label = draft.label.trim() || 'T?'
  const areaId = draft.place === OTHER ? null : draft.place
  const beside = tables.filter((t) => t.areaId === areaId)
  const shown = beside.slice(-PREVIEW_TABLES)
  const seats = seatsOf(draft)
  return (
    <CustomerPreview title="How it will look">
      <p className="text-small font-semibold text-text-muted">On your Orders page</p>
      <div className="space-y-2 rounded-xl border border-border bg-surface p-3">
        <p className="truncate text-caption font-extrabold uppercase tracking-wide text-primary">
          {placeName(draft.place, areas)}
        </p>
        <div className="flex flex-wrap gap-2">
          {[
            ...shown.map((t) => ({ key: t.id, label: t.label, seats: t.capacity, fresh: false })),
            { key: 'draft', label, seats, fresh: true },
          ].map((t) => (
            <span key={t.key} className="w-14 text-center">
              <span
                className={cn(
                  'mx-auto block size-14 rounded-xl p-1',
                  t.fresh
                    ? 'bg-primary text-primary-foreground'
                    : 'bg-surface-muted text-text-muted',
                )}
              >
                <TableArt seats={t.seats} label={t.label} />
              </span>
              <span className="block truncate text-[11px] font-bold text-foreground">
                {t.label}
              </span>
            </span>
          ))}
        </div>
        {beside.length > shown.length && (
          <p className="text-[11px] text-text-muted">+ {beside.length - shown.length} more here</p>
        )}
      </div>
      <p className="text-small font-semibold text-text-muted">When a customer scans its QR</p>
      <YourTableCard table={{ label, capacity: seats }} />
    </CustomerPreview>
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
          <DialogDescription>
            Print it and place it on the table. Scanning opens the menu bound to this table.
          </DialogDescription>
        </DialogHeader>

        <div className="flex flex-col items-center gap-4">
          <div className="rounded-2xl bg-white p-4 shadow-soft">
            {dataUrl ? (
              <img
                src={dataUrl}
                alt={`QR for ${table?.label}`}
                className="size-52"
                width={208}
                height={208}
              />
            ) : (
              <div className="grid size-52 place-items-center">
                <Spinner size={28} />
              </div>
            )}
          </div>
          {table?.qrUrl && (
            <p className="max-w-xs break-all text-center text-small text-text-muted">
              {table.qrUrl}
            </p>
          )}
        </div>

        <div className="flex justify-end gap-2">
          <Button
            variant="outline"
            leftIcon={<Link2 className="size-4" />}
            onClick={() => void copyLink()}
          >
            Copy link
          </Button>
          <Button
            leftIcon={<Download className="size-4" />}
            disabled={!dataUrl}
            onClick={() =>
              dataUrl &&
              table &&
              downloadDataUrl(dataUrl, `${table.label.replace(/\s+/g, '-').toLowerCase()}-qr.png`)
            }
          >
            PNG
          </Button>
        </div>
      </DialogContent>
    </Dialog>
  )
}
