import { useRef, useState, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { AlignCenter, AlignLeft, AlignRight, ArrowDown, ArrowUp, ImagePlus, Store, Trash2 } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Switch } from '@/components/ui/switch'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import { MAX_WORDS } from '../billDesign'
import { logoFromPicture, type LineAlign, type LineSize } from '../billLogo'
import { KINDS } from './billKinds'
import type { BillEditor, EditorLine } from './useBillEditor'

const SIZES: { value: LineSize; label: string }[] = [
  { value: 1, label: 'Small' },
  { value: 2, label: 'Medium' },
  { value: 3, label: 'Large' },
]
const SIDES: { value: LineAlign; label: string; icon: ReactNode }[] = [
  { value: 'L', label: 'Left', icon: <AlignLeft className="size-4" aria-hidden /> },
  { value: 'C', label: 'Centre', icon: <AlignCenter className="size-4" aria-hidden /> },
  { value: 'R', label: 'Right', icon: <AlignRight className="size-4" aria-hidden /> },
]

/** What can be changed on the picked line. */
export function LinePanel({ line, editor, shopWords, logoSource, order, onMove }: {
  line: EditorLine
  editor: BillEditor
  /** What prints while the shop has typed nothing of its own. */
  shopWords: string | null
  /** The shop's picture on Listee. */
  logoSource: string | null
  /** Its place among the lines that show, for the arrows. */
  order: { first: boolean; last: boolean }
  onMove: (by: -1 | 1) => void
}) {
  const kind = KINDS[line.k]
  const set = (patch: Partial<EditorLine>, step?: string) => editor.edit(line.id, patch, step)

  return (
    <div className="space-y-4">
      {line.k === 'logo' && <LogoPicker editor={editor} source={logoSource} />}

      {kind.words && (
        <div className="space-y-1.5">
          <Label htmlFor="bill-words">Words</Label>
          <Textarea
            id="bill-words"
            value={line.t ?? ''}
            placeholder={shopWords ?? kind.example}
            maxLength={MAX_WORDS}
            onChange={(e) => set({ t: e.target.value || null }, `words-${line.id}`)}
          />
          {shopWords && (
            <p className="text-small text-text-secondary">
              {line.t ? (
                <button type="button" className="font-semibold text-primary" onClick={() => set({ t: null })}>
                  Use “{shopWords}” again
                </button>
              ) : (
                'Taken from your shop details. Type here to write it your way on the bill.'
              )}
            </p>
          )}
        </div>
      )}

      {line.k === 'review' && (
        <div className="space-y-1.5">
          <Label htmlFor="bill-link">Link the QR opens</Label>
          <Input id="bill-link" type="url" inputMode="url" value={line.u ?? ''} placeholder="https://" onChange={(e) => set({ u: e.target.value.trim() || null }, `link-${line.id}`)} />
          <p className="text-small text-text-secondary">Your Listee review page, or paste your Google review link.</p>
        </div>
      )}

      {kind.options && (
        <div className="divide-y divide-border rounded-xl border border-border">
          {Object.entries(kind.options).map(([key, label]) => (
            <label key={key} className="flex min-h-12 items-center justify-between gap-3 px-3">
              <span className="text-caption font-semibold">{label}</span>
              <Switch checked={line.o?.[key] !== false} onCheckedChange={(v) => set({ o: { ...line.o, [key]: v } })} />
            </label>
          ))}
        </div>
      )}

      {kind.sizes && <Choice label="Size" value={line.z} options={SIZES} onChange={(z) => set({ z })} />}
      {kind.letters && (
        <Choice
          label="Letters"
          value={line.b}
          options={[
            { value: false, label: 'Normal' },
            { value: true, label: 'Bold' },
          ]}
          onChange={(b) => set({ b })}
        />
      )}
      {kind.sides && <Choice label="Side" value={line.a} options={SIDES} onChange={(a) => set({ a })} />}

      <div className="grid grid-cols-2 gap-2">
        <Button size="md" variant="outline" disabled={order.first} leftIcon={<ArrowUp className="size-4" />} onClick={() => onMove(-1)}>
          Move up
        </Button>
        <Button size="md" variant="outline" disabled={order.last} leftIcon={<ArrowDown className="size-4" />} onClick={() => onMove(1)}>
          Move down
        </Button>
      </div>

      {kind.from && (
        <Link to={kind.from.to} className="flex min-h-11 items-center justify-between gap-3 rounded-lg bg-surface-muted px-3 text-caption font-semibold text-text-secondary hover:text-primary">
          <span>{kind.from.label}</span>
          <span aria-hidden>→</span>
        </Link>
      )}
      {kind.stays ? (
        <p className="rounded-xl bg-primary-soft p-3 text-small text-foreground">{kind.stays}</p>
      ) : (
        <Button size="md" variant="ghost" fullWidth className="text-danger" leftIcon={<Trash2 className="size-4" />} onClick={() => editor.remove(line.id)}>
          Take off the bill
        </Button>
      )}
    </div>
  )
}

function Choice<T extends string | number | boolean>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string; icon?: ReactNode }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="space-y-1.5">
      <p className="text-caption font-semibold text-foreground">{label}</p>
      <div className="flex gap-2">
        {options.map((o) => (
          <button
            key={String(o.value)}
            type="button"
            aria-pressed={o.value === value}
            onClick={() => o.value !== value && onChange(o.value)}
            className={cn(
              'flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border text-caption font-bold transition-colors',
              o.value === value ? 'border-primary bg-primary-soft text-primary' : 'border-border bg-surface hover:bg-surface-muted',
            )}
          >
            {o.icon}
            {o.label}
          </button>
        ))}
      </div>
    </div>
  )
}

function LogoPicker({ editor, source }: { editor: BillEditor; source: string | null }) {
  const input = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)

  async function use(read: () => Promise<Blob>) {
    setBusy(true)
    try {
      editor.setLogo(await logoFromPicture(await read()))
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'This picture could not be opened.')
    } finally {
      setBusy(false)
    }
  }

  async function shopPicture(): Promise<Blob> {
    const res = await fetch(source ?? '').catch(() => null)
    if (!res?.ok) throw new Error('Your shop logo could not be loaded. Pick the picture from this device.')
    return res.blob()
  }

  return (
    <div className="space-y-2">
      <input
        ref={input}
        type="file"
        accept="image/*"
        className="sr-only"
        aria-label="Logo picture"
        onChange={(e) => {
          const file = e.target.files?.[0]
          e.target.value = ''
          if (file) void use(() => Promise.resolve(file))
        }}
      />
      {source && (
        <Button size="md" fullWidth variant={editor.now.logo ? 'outline' : 'primary'} isLoading={busy} leftIcon={<Store className="size-4" />} onClick={() => void use(shopPicture)}>
          Use my shop logo
        </Button>
      )}
      <Button size="md" fullWidth variant="outline" disabled={busy} leftIcon={<ImagePlus className="size-4" />} onClick={() => input.current?.click()}>
        {editor.now.logo ? 'Pick another picture' : 'Pick a picture'}
      </Button>
      <p className="text-small text-text-secondary">Receipt printers print in black only. A simple, dark logo on white looks best.</p>
    </div>
  )
}
