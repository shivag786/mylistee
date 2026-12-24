import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Armchair, X } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { Spinner } from '@/components/feedback/Spinner'
import { ROUTES } from '@/constants/routes'
import { useTables } from '@/features/owner/hooks/useServiceSettings'
import { shopPreviewUrl, type PreviewKind } from '@/features/store/shopPreview'
import { cn } from '@/utils/cn'

/** Taps and typing that must do nothing in the preview; scrolling stays. */
const BLOCKED = ['click', 'auxclick', 'pointerdown', 'mousedown', 'keydown', 'submit'] as const

/**
 * The shop's page on a customer's phone, with table QR or online orders on and
 * off, before the owner decides. To look at only: it scrolls, nothing in it can
 * be tapped, and it changes nothing.
 */
export function ShopPreviewDialog({
  slug,
  kind,
  on,
  onClose,
}: {
  slug: string
  kind: PreviewKind
  /** How the switch is now: that look opens first. */
  on: boolean
  onClose: () => void
}) {
  const [show, setShow] = useState(on)
  const [loaded, setLoaded] = useState<string | null>(null)
  const frame = useRef<HTMLIFrameElement>(null)
  const tables = useTables()
  const table = tables.data?.find((t) => t.status === 'active')
  const waiting = kind === 'table' && tables.isLoading
  const noTable = kind === 'table' && !waiting && !table
  const src = shopPreviewUrl(slug, kind, show, table?.id)

  useEffect(() => setLoaded(null), [src])

  function lock() {
    const doc = frame.current?.contentDocument
    if (!doc) return
    for (const type of BLOCKED) {
      doc.addEventListener(
        type,
        (e) => {
          if (type !== 'pointerdown' && type !== 'mousedown') e.preventDefault()
          e.stopImmediatePropagation()
        },
        true,
      )
    }
    setLoaded(src)
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        showCloseButton={false}
        className="flex h-dvh max-h-dvh max-w-full flex-col gap-3 rounded-none border-0 bg-surface p-3 sm:h-[min(52rem,96dvh)] sm:max-w-md sm:rounded-dialog sm:p-4"
      >
        <div className="flex items-start gap-3">
          <div className="min-w-0 flex-1">
            <DialogTitle className="text-body-lg font-extrabold text-foreground">
              {kind === 'table' ? 'Table QR menu on a phone' : 'Online menu on a phone'}
            </DialogTitle>
            <DialogDescription className="text-caption text-text-secondary">Only to look at. Nothing changes here.</DialogDescription>
          </div>
          <DialogClose className="grid size-12 shrink-0 place-items-center rounded-full bg-surface-muted text-foreground outline-none focus-visible:ring-2 focus-visible:ring-primary">
            <X className="size-6" aria-hidden />
            <span className="sr-only">Close the preview</span>
          </DialogClose>
        </div>

        <div role="radiogroup" aria-label="Show the menu with orders" className="isolate grid grid-cols-2 gap-1 rounded-xl bg-surface-muted p-1">
          {[true, false].map((v) => (
            <button
              key={String(v)}
              type="button"
              role="radio"
              aria-checked={show === v}
              onClick={() => setShow(v)}
              className={cn('relative h-11 rounded-lg text-body font-bold', show === v ? 'text-primary' : 'text-text-secondary')}
            >
              {show === v && <motion.span layoutId="preview-state" className="absolute inset-0 -z-10 rounded-lg bg-surface shadow-sm" />}
              {v ? 'When ON' : 'When OFF'}
            </button>
          ))}
        </div>

        <div className="relative mx-auto min-h-0 w-full max-w-96 flex-1 overflow-hidden rounded-3xl border-4 border-foreground bg-background">
          {noTable ? (
            <div className="flex h-full flex-col items-center justify-center gap-3 p-6 text-center">
              <Armchair className="size-10 text-text-muted" aria-hidden />
              <p className="text-body font-semibold text-foreground">Add a table first</p>
              <p className="text-caption text-text-secondary">Each table gets its own QR. Then you can see its menu here.</p>
              <Button asChild>
                <Link to={`${ROUTES.owner.tables}?add=1`}>Add table</Link>
              </Button>
            </div>
          ) : (
            <>
              {!waiting && (
                <iframe
                  key={src}
                  ref={frame}
                  src={src}
                  title={`Shop page with orders ${show ? 'on' : 'off'}`}
                  onLoad={lock}
                  className="size-full border-0"
                />
              )}
              {loaded !== src && (
                <div className="absolute inset-0 grid place-items-center bg-background">
                  <Spinner size={28} label="Loading the preview" />
                </div>
              )}
            </>
          )}
        </div>

        <Button fullWidth size="lg" className="shrink-0" onClick={onClose} leftIcon={<X className="size-5" />}>
          Close preview
        </Button>
      </DialogContent>
    </Dialog>
  )
}
