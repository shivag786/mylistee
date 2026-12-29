import { useCallback, useMemo, useState } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Plus, Printer, ReceiptText, Redo2, RotateCcw, Undo2 } from 'lucide-react'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { MESSAGES } from '@/constants/messages'
import { ROUTES } from '@/constants/routes'
import { SettingsHeader } from '@/features/owner/components/SettingsHeader'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'
import type { OwnerBusiness } from '@/features/owner/types'
import { billShop, MAX_LINES, useSaveBillDesign, type BillLineKind } from '@/features/pos/billDesign'
import { ADD_ORDER, KINDS, LAYOUTS, sampleOrder, type Layout } from '@/features/pos/billDesigner/billKinds'
import { BillPaper } from '@/features/pos/billDesigner/BillPaper'
import { LinePanel } from '@/features/pos/billDesigner/LinePanel'
import { shownLines } from '@/features/pos/billDesigner/shownLines'
import { arrangeShown, toDesign, useBillEditor, type EditorLine } from '@/features/pos/billDesigner/useBillEditor'
import { usePrinterSettings } from '@/features/pos/printerStore'
import { billLines, PAPERS, printPages, type PaperWidth } from '@/features/pos/printing'
import { usePosBilling, type BillingSettings } from '@/features/pos/upi'
import { useIsMobile } from '@/hooks/useIsMobile'
import { usePageTitle } from '@/hooks/usePageTitle'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'

/** Bill design (Settings → Bill design): the shop lays out its own printed bill. */
export function BillDesignPage() {
  usePageTitle('Bill design')
  const shop = useOwnerBusiness()
  const billing = usePosBilling()

  if (shop.isLoading || billing.isLoading) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading your bill" />
      </div>
    )
  }
  if (!shop.data || !billing.data) return <ErrorState onRetry={() => void Promise.all([shop.refetch(), billing.refetch()])} />
  return <Designer business={shop.data} billing={billing.data} />
}

function Designer({ business, billing }: { business: OwnerBusiness; billing: BillingSettings }) {
  const device = usePrinterSettings()
  const reduce = useReducedMotion()
  const phone = useIsMobile()
  const save = useSaveBillDesign()
  const reviewLink = `${window.location.origin}${ROUTES.reviewLink(business.slug)}`
  const editor = useBillEditor(billing.billDesign, reviewLink, business.id)
  const [paper, setPaper] = useState<PaperWidth>(device.paper)
  const [paid, setPaid] = useState(true)
  const [length, setLength] = useState(0)
  const [resetting, setResetting] = useState(false)
  const [printing, setPrinting] = useState(false)
  const { now, picked } = editor

  const order = useMemo(() => sampleOrder(business, billing, paid), [business, billing, paid])
  const shop = useMemo(() => billShop(business, billing), [business, billing])
  const shown = useMemo(() => shownLines(now, order, shop, device.footer, paper), [now, order, shop, device.footer, paper])
  const onLength = useCallback((cm: number) => setLength(cm), [])

  async function submit() {
    try {
      await save.mutateAsync(toDesign(now))
      editor.markSaved()
      toast.success('Saved. Your next bill prints like this.')
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  async function testPrint() {
    setPrinting(true)
    try {
      // A made-up bill: its UPI QR must not ask for money.
      const design = toDesign(now)
      const upi = shop.upi ? { ...shop.upi, withAmount: false } : null
      await printPages([billLines(order, { ...shop, upi, design }, device.footer)], device)
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'Could not print.')
    } finally {
      setPrinting(false)
    }
  }

  // Moves go past the lines that show: one that prints nothing now would look like a dead button.
  const index = picked ? shown.findIndex((s) => s.line.id === picked.id) : -1
  const panel = picked && (
    <LinePanel
      key={picked.id}
      line={picked}
      editor={editor}
      shopWords={shopWords(picked, business, billing, device.footer)}
      logoSource={business.logoUrl}
      order={{ first: index <= 0, last: index < 0 || index === shown.length - 1 }}
      onMove={(by) => editor.arrange(moveOne(now.lines, shown.map((s) => s.line), index, by))}
    />
  )
  const missing = ADD_ORDER.filter((k) => KINDS[k].many || !now.lines.some((l) => l.k === k))

  return (
    <div className={cn('space-y-4', phone && picked && 'pb-[55dvh]')}>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <SettingsHeader
          title="Bill design"
          hint="Your printed bill, your way. The same on every computer and printer of your shop."
          icon={<ReceiptText className="size-5" />}
        />
        <div className="flex w-full gap-2 sm:w-auto">
          <Button size="icon" variant="outline" className="p-0" aria-label="Undo" disabled={!editor.canUndo} onClick={editor.undo}>
            <Undo2 className="size-5" />
          </Button>
          <Button size="icon" variant="outline" className="p-0" aria-label="Redo" disabled={!editor.canRedo} onClick={editor.redo}>
            <Redo2 className="size-5" />
          </Button>
          <Button size="md" variant="outline" className="flex-1 sm:flex-none" leftIcon={<Printer className="size-4" />} isLoading={printing} onClick={() => void testPrint()}>
            Test print
          </Button>
          <Button size="md" className="flex-1 sm:flex-none" disabled={!editor.dirty} isLoading={save.isPending} onClick={() => void submit()}>
            {editor.dirty ? 'Save' : 'Saved'}
          </Button>
        </div>
      </div>

      <div className="grid items-start gap-5 md:grid-cols-[minmax(0,1fr)_290px] xl:grid-cols-[230px_minmax(0,1fr)_310px]">
        <section className="min-w-0 rounded-3xl bg-primary px-3 pt-4 pb-8 sm:px-6 md:row-span-2 xl:col-start-2 xl:row-span-1">
          <div className="mb-4 flex flex-wrap justify-center gap-2">
            <Switcher label="Paper" value={paper} options={PAPERS.map((p) => ({ value: p.mm, label: p.inch }))} onChange={setPaper} />
            <Switcher
              label="Bill"
              value={paid}
              options={[
                { value: true, label: 'Paid' },
                { value: false, label: 'Not paid' },
              ]}
              onChange={setPaid}
            />
          </div>
          <BillPaper editor={editor} shown={shown} paper={paper} onLength={onLength} />
          <p className="mx-auto mt-4 max-w-md text-center text-caption text-primary-foreground">
            About {length} cm of paper. <span className="pointer-coarse:hidden">Drag a line to move it, or click it to change it.</span>
            <span className="hidden pointer-coarse:inline">Hold a line and drag it, or tap it to change it.</span>
          </p>
        </section>

        {!phone && (
          <aside className="min-w-0 rounded-2xl border border-border bg-surface p-4 md:col-start-2 xl:sticky xl:top-20 xl:col-start-3 xl:row-start-1">
            <h2 className="mb-3 text-body-lg font-bold text-foreground">{picked ? KINDS[picked.k].name : 'Change a line'}</h2>
            {panel || <p className="text-body text-text-secondary">Pick any line on the bill to change its words, size or side.</p>}
          </aside>
        )}

        <aside className="min-w-0 space-y-6 md:col-start-2 xl:col-start-1 xl:row-start-1">
          <section className="space-y-2">
            <h2 className="text-body-lg font-bold text-foreground">Ready layouts</h2>
            <div className="grid grid-cols-2 gap-2 md:grid-cols-1">
              {LAYOUTS.map((l) => (
                <LayoutButton key={l.id} layout={l} onPick={() => editor.use(l)} />
              ))}
            </div>
          </section>
          <section className="space-y-2">
            <h2 className="text-body-lg font-bold text-foreground">Add to the bill</h2>
            <div className="grid gap-2 sm:grid-cols-2 md:grid-cols-1">
              {missing.map((k) => (
                <AddButton key={k} kind={k} disabled={now.lines.length >= MAX_LINES} onAdd={() => editor.add(k)} />
              ))}
            </div>
          </section>
          {billing.billDesign && (
            <Button variant="ghost" size="md" fullWidth leftIcon={<RotateCcw className="size-4" />} onClick={() => setResetting(true)}>
              Go back to the standard bill
            </Button>
          )}
        </aside>
      </div>

      <AnimatePresence>
        {phone && picked && (
          <motion.div
            key="line"
            role="region"
            aria-label={KINDS[picked.k].name}
            initial={reduce ? false : { y: '100%' }}
            animate={{ y: 0 }}
            exit={reduce ? { opacity: 0 } : { y: '100%' }}
            transition={{ type: 'spring', stiffness: 420, damping: 40 }}
            className="fixed inset-x-0 bottom-0 z-50 max-h-[52dvh] overflow-y-auto overscroll-contain rounded-t-3xl border-t border-border bg-surface px-4 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-[0_-12px_32px_-12px_rgba(0,0,0,0.35)]"
          >
            <div className="sticky top-0 z-10 -mx-4 mb-2 flex items-center justify-between gap-3 bg-surface px-4 py-2.5">
              <h2 className="text-body-lg font-bold text-foreground">{KINDS[picked.k].name}</h2>
              <Button size="sm" variant="outline" onClick={() => editor.pick(null)}>
                Done
              </Button>
            </div>
            {panel}
          </motion.div>
        )}
      </AnimatePresence>

      <ConfirmationDialog
        open={resetting}
        onOpenChange={setResetting}
        title="Go back to the standard bill?"
        description="Your own layout, words and logo are removed from the bill for the whole shop."
        confirmLabel="Use standard bill"
        destructive
        isLoading={save.isPending}
        onConfirm={() =>
          save.mutate(null, {
            onSuccess: () => {
              editor.reset()
              setResetting(false)
              toast.success('Bills print the standard way again.')
            },
            onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
          })
        }
      />
    </div>
  )
}

/** What a line prints from the shop's own details while nothing is typed. */
function shopWords(line: EditorLine, shop: OwnerBusiness, billing: BillingSettings, footer: string): string | null {
  switch (line.k) {
    case 'name':
      return shop.name.toUpperCase()
    case 'address':
      return [shop.address, shop.city].filter(Boolean).join(', ') || null
    case 'phone':
      return shop.phone ? `Ph: ${shop.phone}` : null
    case 'thanks':
      return billing.billFooter?.trim() || footer.trim() || null
    default:
      return null
  }
}

function moveOne(all: EditorLine[], shown: EditorLine[], from: number, by: -1 | 1): EditorLine[] {
  const next = [...shown]
  const [line] = next.splice(from, 1)
  next.splice(from + by, 0, line)
  return arrangeShown(all, next)
}

function Switcher<T extends string | number | boolean>({ label, value, options, onChange }: {
  label: string
  value: T
  options: { value: T; label: string }[]
  onChange: (value: T) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex rounded-xl bg-black/20 p-1">
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-10 rounded-lg px-3 text-caption font-bold transition-colors',
            o.value === value ? 'bg-white text-black' : 'text-primary-foreground hover:bg-white/10',
          )}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

function LayoutButton({ layout, onPick }: { layout: Layout; onPick: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      onClick={onPick}
      className="min-h-14 rounded-xl border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-primary/50"
    >
      <span className="block text-caption font-bold text-foreground">{layout.name}</span>
      <span className="block text-small text-text-secondary">{layout.about}</span>
    </motion.button>
  )
}

function AddButton({ kind, disabled, onAdd }: { kind: BillLineKind; disabled: boolean; onAdd: () => void }) {
  return (
    <motion.button
      type="button"
      whileTap={{ scale: 0.98 }}
      disabled={disabled}
      onClick={onAdd}
      className="flex min-h-14 items-center gap-3 rounded-xl border border-border bg-surface px-3 py-2 text-left transition-colors hover:border-primary/50 disabled:opacity-50"
    >
      <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-gold text-gold-foreground">
        <Plus className="size-4" aria-hidden />
      </span>
      <span className="min-w-0">
        <span className="block text-caption font-bold text-foreground">{KINDS[kind].name}</span>
        <span className="block text-small text-text-secondary">{KINDS[kind].about}</span>
      </span>
    </motion.button>
  )
}
