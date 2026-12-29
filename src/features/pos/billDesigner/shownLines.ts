import type { Order } from '@/features/owner/orderTypes'
import { billParts, lineHtml, type PaperWidth, type ShopInfo } from '../printing'
import { KINDS } from './billKinds'
import type { EditorLine, EditorState } from './useBillEditor'

/** What an empty line shows in the preview only: it prints nothing until it is filled. */
function hintFor(line: EditorLine, order: Order, upiOn: boolean): string | null {
  if (line.k === 'fssai') return 'Add your FSSAI number'
  if (line.k === 'upi') return order.status === 'confirmed' && !upiOn ? 'UPI QR is off' : null
  if (line.k === 'review') return 'Add your review link'
  return KINDS[line.k].needs ?? null
}

export interface ShownLine {
  line: EditorLine
  html: string
  hint: string | null
}

/** The lines that show on the paper: what each prints, or a hint where it is still empty. */
export function shownLines({ lines, logo }: EditorState, order: Order, shop: ShopInfo, footer: string, paper: PaperWidth): ShownLine[] {
  const parts = billParts(lines, order, { ...shop, design: { lines, logo } }, footer)
  return lines.flatMap((line, i) => {
    const html = parts[i].map((l) => lineHtml(l, paper)).join('')
    const hint = html ? null : hintFor(line, order, Boolean(shop.upi))
    return html || hint ? [{ line, html, hint }] : []
  })
}
