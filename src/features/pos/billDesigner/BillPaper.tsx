import { useEffect, useLayoutEffect, useRef, useState, type KeyboardEvent, type PointerEvent as ReactPointerEvent } from 'react'
import { createPortal } from 'react-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { lineHtml, PRINTABLE_MM, RECEIPT_FONT, receiptCss, type PaperWidth } from '../printing'
import { KINDS } from './billKinds'
import type { ShownLine } from './shownLines'
import { arrangeShown, type BillEditor } from './useBillEditor'
import { useLineDrag } from './useLineDrag'

const PX_PER_MM = 96 / 25.4
/** Text size of a slip, and how much larger the preview may show it. */
const LETTER_PX = 11
const ZOOM = { min: 0.9, max: 1.45 }
/** How far down a phone's screen the picked line rests, above the panel. */
const PICKED_AT = 0.2

/**
 * The bill as it will print, on a counter: each line can be dragged to a new
 * place, or picked to change it. It is drawn by the printing code itself, so
 * what shows here is what comes out.
 */
export function BillPaper({ editor, shown, paper, onLength }: {
  editor: BillEditor
  shown: ShownLine[]
  paper: PaperWidth
  /** The slip's length in cm, whenever it changes. */
  onLength: (cm: number) => void
}) {
  const box = useRef<HTMLDivElement>(null)
  const slip = useRef<HTMLDivElement>(null)
  const list = useRef<HTMLUListElement>(null)
  const [zoom, setZoom] = useState(1)
  const phone = useIsMobile()
  const reduce = useReducedMotion()
  const { lines } = editor.now

  // As large as fits: 3 inch paper fills a phone, and 2 inch keeps its true share of it.
  useLayoutEffect(() => {
    const el = box.current
    if (!el) return
    const fit = () => setZoom(Math.min(ZOOM.max, Math.max(ZOOM.min, el.clientWidth / (80 * PX_PER_MM))))
    fit()
    const watch = new ResizeObserver(fit)
    watch.observe(el)
    return () => watch.disconnect()
  }, [])

  // On a phone the panel covers the lower half: bring the picked line up into sight.
  const pickedId = editor.picked?.id
  useEffect(() => {
    if (!phone || !pickedId) return
    const el = list.current?.querySelector(`[data-id="${pickedId}"]`)
    if (el) window.scrollTo({ top: window.scrollY + el.getBoundingClientRect().top - window.innerHeight * PICKED_AT, behavior: reduce ? 'auto' : 'smooth' })
  }, [phone, pickedId, reduce])

  const byId = new Map(shown.map((s) => [s.line.id, s]))
  const arrange = (order: string[]) => editor.arrange(arrangeShown(lines, order.flatMap((id) => byId.get(id)?.line ?? [])))
  const { held, ghost, press } = useLineDrag({ list, ids: shown.map((s) => s.line.id), onTap: editor.pick, onDrop: arrange })
  // While a line is held, only this order moves; the bill changes once it is dropped.
  const ids = held?.ids ?? shown.map((s) => s.line.id)
  const lifted = held && byId.get(held.id)
  const font = `${LETTER_PX * zoom}px/1.4 ${RECEIPT_FONT}`

  useEffect(() => {
    const el = slip.current
    if (!el) return
    const measure = () => onLength(Math.round(el.offsetHeight / zoom / PX_PER_MM / 10))
    measure()
    const watch = new ResizeObserver(measure)
    watch.observe(el)
    return () => watch.disconnect()
  }, [zoom, onLength])

  return (
    <div ref={box} className="w-full">
      <style>{receiptCss('.bill-paper', zoom)}</style>
      <div aria-hidden className="mx-auto h-4 w-full max-w-xl rounded-lg bg-black/50 shadow-[inset_0_-5px_0_rgba(0,0,0,0.45)]" />
      <div className="-mt-2 overflow-x-clip pb-1">
        <div
          ref={slip}
          className="bill-paper relative mx-auto bg-white text-black shadow-lg"
          style={{
            width: `${paper * zoom}mm`,
            maxWidth: '100%',
            padding: `${7 * zoom}mm ${((paper - PRINTABLE_MM[paper]) / 2) * zoom}mm ${5 * zoom}mm`,
            font,
          }}
        >
          <ul ref={list} aria-label="Lines of the bill, top to bottom" className="m-0 list-none p-0">
            {ids.map((id) => {
              const part = byId.get(id)
              return part ? (
                <PaperLine
                  key={id}
                  id={id}
                  name={KINDS[part.line.k].name}
                  html={part.html}
                  hint={part.hint}
                  picked={editor.picked?.id === id}
                  held={held?.id === id}
                  onPress={(e) => press(e, id)}
                  onPick={() => editor.pick(id)}
                  onStep={(by) => {
                    const at = ids.indexOf(id)
                    const next = [...ids]
                    next.splice(at, 1)
                    next.splice(Math.min(next.length, Math.max(0, at + by)), 0, id)
                    if (next[at] !== id) arrange(next)
                  }}
                />
              ) : null
            })}
          </ul>
          <div dangerouslySetInnerHTML={{ __html: lineHtml({ kind: 'center', text: 'Powered by Listee', dim: true }, paper) }} />
        </div>
      </div>
      {held && lifted &&
        createPortal(
          <div
            ref={ghost}
            aria-hidden
            className="bill-paper pointer-events-none fixed top-0 z-50 max-h-44 overflow-hidden bg-white px-1 text-black opacity-95 shadow-2xl outline-2 outline-gold"
            style={{ left: held.left, width: held.width, font }}
          >
            <LineLook html={lifted.html} hint={lifted.hint} />
          </div>,
          document.body,
        )}
    </div>
  )
}

function LineLook({ html, hint }: { html: string; hint: string | null }) {
  return hint ? (
    <p className="rounded border border-dashed border-primary/50 px-2 py-0.5 text-center font-sans text-small text-primary">{hint}</p>
  ) : (
    <div className="pointer-events-none" dangerouslySetInnerHTML={{ __html: html }} />
  )
}

function PaperLine({ id, name, html, hint, picked, held, onPress, onPick, onStep }: {
  id: string
  name: string
  html: string
  hint: string | null
  picked: boolean
  held: boolean
  onPress: (e: ReactPointerEvent<HTMLElement>) => void
  onPick: () => void
  onStep: (by: number) => void
}) {
  const reduce = useReducedMotion()

  function key(e: KeyboardEvent) {
    if (e.key === 'Enter' || e.key === ' ') onPick()
    else if (e.altKey && e.key === 'ArrowUp') onStep(-1)
    else if (e.altKey && e.key === 'ArrowDown') onStep(1)
    else return
    e.preventDefault()
  }

  return (
    <motion.li
      layout={reduce ? false : 'position'}
      transition={{ type: 'spring', stiffness: 700, damping: 50 }}
      data-id={id}
      onPointerDown={onPress}
      onKeyDown={key}
      onContextMenu={(e) => e.preventDefault()}
      tabIndex={0}
      role="button"
      aria-pressed={picked}
      aria-label={`${name}${hint ? ', empty' : ''}. Enter to change it, Alt and an arrow to move it.`}
      className={cn(
        // Flow root: a dividing line's own margins count in the line's height.
        'relative flow-root cursor-grab touch-pan-y rounded bg-white outline-1 outline-offset-1 outline-transparent select-none [-webkit-touch-callout:none]',
        'hover:outline-dashed hover:outline-primary/60 focus-visible:outline-2 focus-visible:outline-primary',
        picked && 'bg-primary-soft outline-2 outline-primary hover:outline-solid',
        held && 'opacity-30',
      )}
    >
      <LineLook html={html} hint={hint} />
    </motion.li>
  )
}

