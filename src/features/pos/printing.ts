/**
 * Receipt printing for the shop: a bill or a kitchen ticket (KOT) from an
 * order, sent one of three ways: through the browser's print dialog (any
 * printer the computer knows); straight to a USB or other Windows printer with
 * the Listee Print program, no dialog; or straight to a Bluetooth (BLE) thermal
 * printer where the browser supports Web Bluetooth. The last two get ESC/POS
 * bytes, so a slip is exactly as long as what is on it.
 *
 * Printer choices live on this device only (localStorage).
 */
import type { Order, OrderItemLine } from '@/features/owner/orderTypes'
import { STANDARD_LINES, type BillDesign, type BillDesignLine } from './billDesign'
import { DOTS_PER_MM, logoDots, logoRaster, logoUrl, type BillLogo, type LineAlign, type LineSize } from './billLogo'
import { listeePrint, type WindowsPrinter } from './listeePrint'
import { drawText, needsDrawing, rasterCommand, wrapWords } from './rasterText'
import { qrModules, qrSvg, upiPayLink, type UpiPayee } from './upi'

export type PaperWidth = 58 | 80
/** The rolls shops buy, by both names: printers are sold in inches, rolls in mm. */
export const PAPERS: { mm: PaperWidth; inch: string }[] = [
  { mm: 58, inch: '2 inch' },
  { mm: 80, inch: '3 inch' },
]

/** "3 inch (80 mm)". */
export function paperLabel(paper: PaperWidth): string {
  return `${PAPERS.find((p) => p.mm === paper)?.inch} (${paper} mm)`
}

/**
 * The paper width a printer's name gives away ("XP-58", "POS-80C", "TM-T82"),
 * else null. Printers have no common way to be asked for it.
 */
export function paperFromName(name: string | null | undefined): PaperWidth | null {
  const n = name ?? ''
  // Not inside a longer number or an address tail ("MPT_80A3").
  const has = (size: string) => new RegExp(`(^|[^0-9])(${size})(mm|[a-z])?($|[^0-9a-z])`, 'i').test(n)
  const three = has('80') || /3 ?inch|TM-?(T8[1238]|M30)/i.test(n)
  const two = has('5[78]') || /2 ?inch|TM-?(P20|M10)|MPT-?(2|II)(?![0-9I])|MTP-?(2|II)(?![0-9I])/i.test(n)
  return three === two ? null : three ? 80 : 58
}

/**
 * The receipt printer among this computer's printers, with its paper: by its
 * name, else by the roll chosen for it in Windows. Null when none looks like one.
 */
export function pickReceiptPrinter(printers: WindowsPrinter[]): { name: string; paper: PaperWidth } | null {
  const found = printers.flatMap((p) => {
    const paper = paperOf(p)
    return paper ? [{ name: p.name, paper, works: !p.problem, isDefault: p.isDefault }] : []
  })
  const best = found.sort((a, b) => Number(b.works) - Number(a.works) || Number(b.isDefault) - Number(a.isDefault))[0]
  return best ? { name: best.name, paper: best.paper } : null
}

/** This Windows printer's roll, or null when neither its name nor Windows tells. */
export function paperOf(p: WindowsPrinter): PaperWidth | null {
  const named = paperFromName(p.name)
  if (named) return named
  const mm = p.paperMm ?? 0
  return mm >= 70 && mm <= 83 ? 80 : mm >= 46 && mm <= 60 ? 58 : null
}

/** usb: any Windows printer, through the Listee Print program. */
export type PrintMode = 'browser' | 'usb' | 'bluetooth'

export interface PrinterSettings {
  mode: PrintMode
  paper: PaperWidth
  /** Print the bill on its own as soon as a POS order is saved. */
  autoPrint: boolean
  /** Also print a kitchen ticket. */
  kot: boolean
  footer: string
  /** The Bluetooth printer last connected on this device: its name and the browser's id for it. */
  btName?: string | null
  btId?: string | null
  /** The Windows printer slips go to in usb mode. */
  usbName?: string | null
}

export interface ShopInfo {
  name: string
  address?: string | null
  phone?: string | null
  /** Set when unpaid bills carry a pay-by-UPI QR. */
  upi?: UpiPayee | null
  /** The shop's own bill layout; none: the standard bill. */
  design?: BillDesign | null
  /** Its saved details, for a bill of its own layout when the order carries none (no GST on it). */
  details?: Partial<NonNullable<Order['seller']>>
}

const KEY = 'listee.printer.v1'

export const DEFAULT_PRINTER: PrinterSettings = {
  mode: 'browser',
  paper: 58,
  autoPrint: false,
  kot: false,
  footer: 'Thank you! Visit again 🙏',
}

export function loadPrinter(): PrinterSettings {
  try {
    const raw = localStorage.getItem(KEY)
    return raw ? { ...DEFAULT_PRINTER, ...(JSON.parse(raw) as Partial<PrinterSettings>) } : DEFAULT_PRINTER
  } catch {
    return DEFAULT_PRINTER
  }
}

export function savePrinter(settings: PrinterSettings): void {
  try {
    localStorage.setItem(KEY, JSON.stringify(settings))
  } catch {
    // Private mode: settings last for this visit only.
  }
}

/* --------------------------------------------------------- the content -- */

export type Line =
  // `dim`: printed lighter — there for reference, not what the eye should catch.
  // `mid`: a little larger than normal (full width kept), between normal and `big`.
  // `size` and `align`: what the shop chose for a line of its bill.
  | { kind: 'center'; text: string; big?: boolean; mid?: boolean; bold?: boolean; dim?: boolean; size?: LineSize; align?: LineAlign }
  | { kind: 'row'; left: string; right: string; bold?: boolean; dim?: boolean }
  | { kind: 'text'; text: string; bold?: boolean; big?: boolean; dim?: boolean }
  | { kind: 'rule'; solid?: boolean }
  | { kind: 'gap' }
  | { kind: 'qr'; data: string; size?: LineSize; align?: LineAlign }
  | { kind: 'logo'; logo: BillLogo; size: LineSize; align: LineAlign }
  // The bill's item table: name, qty, rate, amount. `head` is the header row.
  | { kind: 'item'; name: string; qty: string; rate: string; amount: string; head?: boolean; noRate?: boolean }
  | { kind: 'sub'; text: string; bold?: boolean }

const rupees = (n: number) => `Rs ${n % 1 === 0 ? n.toFixed(0) : n.toFixed(2)}`
const money = (n: number) => n.toFixed(2)

function when(order: Order): string {
  const iso = order.placedAt ?? order.createdAt
  const d = iso ? new Date(iso) : new Date()
  // Always Indian time, whatever the computer's own clock zone is set to.
  return d.toLocaleString('en-IN', {
    day: '2-digit',
    month: 'short',
    year: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Kolkata',
  })
}

/** "03:57 PM", Indian time. */
function clock(iso: string): string {
  return new Date(iso).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', timeZone: 'Asia/Kolkata' }).toUpperCase()
}

/** The bill's number, date, place and people. */
function detailLines(order: Order, show: Record<string, boolean>): Line[] {
  const lines: Line[] = [
    {
      kind: 'row',
      left: order.invoiceNo ? `Inv: ${order.invoiceNo}` : `Bill: ${order.token}`,
      right: order.invoiceNo ? `Token ${order.token}` : order.serial ? `No. ${order.serial}` : '',
    },
    { kind: 'text', text: when(order) },
  ]
  if (show.type) {
    lines.push({ kind: 'text', text: [order.serviceLabel, order.tableLabel && `Table ${order.tableLabel}${order.tableTag ? ` (${order.tableTag})` : ''}`].filter(Boolean).join(' · ') })
  }
  const who = [order.customerName, order.deliveryPhone].filter(Boolean).join(' · ')
  if (show.cust && who) lines.push({ kind: 'text', text: `Cust: ${who}` })
  if (show.by && order.createdBy) lines.push({ kind: 'text', text: `By: ${order.createdBy}`, dim: true })
  if (order.serviceAddress) lines.push({ kind: 'text', text: `Deliver to: ${order.serviceAddress}` })
  return lines
}

/** The item table, tax, total and how it was paid: one piece, so the bill always adds up. */
function itemLines(order: Order, show: Record<string, boolean>): Line[] {
  const lines: Line[] = [
    { kind: 'rule' },
    { kind: 'item', name: 'Item', qty: 'Qty', rate: 'Rate', amount: 'Amt', head: true, noRate: !show.rate },
    { kind: 'rule' },
  ]
  // One line per dish on the customer's bill, however many KOTs it came in.
  const merged = new Map<string, OrderItemLine>()
  for (const item of order.items) {
    const key = [item.name, item.unitPrice, (item.addons ?? []).join(','), item.note ?? ''].join('|')
    const had = merged.get(key)
    merged.set(key, had ? { ...had, quantity: had.quantity + item.quantity, lineTotal: had.lineTotal + item.lineTotal } : { ...item })
  }
  for (const item of merged.values()) {
    const rate = item.unitPrice % 1 === 0 ? item.unitPrice.toFixed(0) : money(item.unitPrice)
    lines.push({ kind: 'item', name: item.name, qty: String(item.quantity), rate, amount: money(item.lineTotal), noRate: !show.rate })
    if (!show.extra) continue
    if (item.addons?.length) lines.push({ kind: 'sub', text: `+ ${item.addons.join(', ')}` })
    if (item.note) lines.push({ kind: 'sub', text: `* ${item.note}` })
  }

  const count = order.items.reduce((s, i) => s + i.quantity, 0)
  lines.push(
    { kind: 'rule' },
    show.count
      ? { kind: 'row', left: `Items: ${count}`, right: `Subtotal ${money(order.subtotal)}` }
      : { kind: 'row', left: 'Subtotal', right: money(order.subtotal) },
  )
  if (order.billDiscount) lines.push({ kind: 'row', left: 'Shop discount', right: `-${money(order.billDiscount)}` })
  if (order.manualDiscount) {
    const pct = order.manualDiscountPercent ? ` ${order.manualDiscountPercent}%` : ''
    lines.push({ kind: 'row', left: `Discount${pct}`, right: `-${money(order.manualDiscount)}` })
  }
  if (order.couponDiscount) lines.push({ kind: 'row', left: `Coupon ${order.couponCode ?? ''}`.trim(), right: `-${money(order.couponDiscount)}` })
  if (order.coinDiscount) lines.push({ kind: 'row', left: 'Coins', right: `-${money(order.coinDiscount)}` })
  if (order.deliveryFee) lines.push({ kind: 'row', left: 'Delivery', right: money(order.deliveryFee) })
  const tax = order.tax
  if (tax) {
    if (tax.serviceCharge) lines.push({ kind: 'row', left: `Service charge ${tax.serviceChargePercent}%`, right: money(tax.serviceCharge) })
    const inc = tax.mode === 'inclusive' ? ' (incl.)' : ''
    const rates = tax.rates?.filter((r) => r.tax > 0) ?? []
    if (rates.length > 0) {
      for (const r of rates) {
        const half = r.rate / 2
        lines.push(
          { kind: 'row', left: `CGST ${half}%${inc}`, right: money(r.tax / 2) },
          { kind: 'row', left: `SGST ${half}%${inc}`, right: money(r.tax / 2) },
        )
      }
    } else if (tax.cgst + tax.sgst > 0) {
      lines.push({ kind: 'row', left: `CGST${inc}`, right: money(tax.cgst) }, { kind: 'row', left: `SGST${inc}`, right: money(tax.sgst) })
    }
    if (tax.roundOff) lines.push({ kind: 'row', left: 'Round off', right: money(tax.roundOff) })
  }
  lines.push(
    { kind: 'rule', solid: true },
    { kind: 'row', left: 'TOTAL', right: rupees(order.total), bold: true },
    { kind: 'rule', solid: true },
  )

  // How it was paid: the parts, or the online advance and what is left.
  const due = order.amountDue ?? order.total
  const paid = order.status === 'paid' || order.status === 'completed'
  if (order.paymentSplit?.length) {
    for (const part of order.paymentSplit) lines.push({ kind: 'row', left: `Paid · ${part.label ?? part.method}`, right: money(part.amount) })
  } else if ((order.onlineAmount ?? 0) > 0 && order.paidOnline) {
    lines.push({ kind: 'row', left: due > 0 && !paid ? 'Listee Pay (advance)' : 'Paid · Listee Pay', right: money(order.onlineAmount ?? 0) })
    if (paid && due > 0) lines.push({ kind: 'row', left: `Paid · ${order.paymentLabel ?? 'Counter'}`, right: money(due) })
  } else if (order.paymentLabel) {
    lines.push({ kind: 'row', left: `Paid · ${order.paymentLabel}`, right: money(order.total) })
  }
  if (!paid && due > 0) lines.push({ kind: 'row', left: 'Due at counter', right: money(due), bold: true })
  if (paid && !order.paymentSplit?.length && !order.paymentLabel && !order.paidOnline) lines.push({ kind: 'center', text: 'PAID', bold: true })
  return lines
}

/** Not paid yet: a QR the customer scans to pay the shop by UPI. */
function upiLines(order: Order, upi: UpiPayee | null | undefined, line: BillDesignLine): Line[] {
  const due = order.amountDue ?? order.total
  if (!upi || (order.status !== 'placed' && order.status !== 'confirmed') || due <= 0) return []
  const align = line.a
  return [
    { kind: 'center', text: line.t ?? 'SCAN & PAY BY UPI', bold: true, align },
    { kind: 'qr', data: upiPayLink(upi, due, `Bill ${order.invoiceNo ?? order.token}`), size: line.z, align },
    { kind: 'center', text: `Pay ${rupees(due)}`, bold: true, align },
    { kind: 'center', text: `UPI: ${upi.vpa}`, align },
  ]
}

/** What one line of the design prints for this order: nothing when it has nothing to say. */
function designLines(line: BillDesignLine, order: Order, shop: ShopInfo, footer: string): Line[] {
  const seller = order.seller ?? (shop.design ? shop.details : null)
  const taxed = seller?.isTaxInvoice ?? Boolean(seller?.gstin && order.tax && order.tax.cgst + order.tax.sgst > 0)
  const show = line.o ?? {}
  const words = (text: string | null | undefined): Line[] =>
    (text?.trim() ?? '')
      .split('\n')
      .filter((t) => t.trim())
      // The standard bill's name keeps its own size, a little under the shop's "medium".
      .map((t) => ({ kind: 'center', text: t, bold: line.b, align: line.a, ...(!shop.design && line.z === 2 ? { mid: true } : { size: line.z }) }))
  const phone = seller?.phone ?? shop.phone
  switch (line.k) {
    case 'logo':
      return shop.design?.logo ? [{ kind: 'logo', logo: shop.design.logo, size: line.z, align: line.a }] : []
    case 'name':
      return words(line.t ?? (seller?.name ?? shop.name).toUpperCase())
    case 'legal':
      return seller?.legalName && seller.legalName !== (seller.name ?? shop.name) ? words(seller.legalName) : []
    case 'address':
      return words(line.t ?? seller?.address ?? shop.address)
    case 'phone':
      return words(line.t ?? (phone ? `Ph: ${phone}` : null))
    case 'gst':
      return words(seller?.gstin && `GSTIN: ${seller.gstin}`)
    case 'fssai':
      return words(seller?.fssai && `FSSAI: ${seller.fssai}`)
    case 'title':
      return taxed ? words('TAX INVOICE') : []
    case 'info':
      return detailLines(order, show)
    case 'items':
      return itemLines(order, show)
    case 'upi':
      return upiLines(order, shop.upi, line)
    case 'review':
      return line.u ? [{ kind: 'qr', data: line.u, size: line.z, align: line.a }, { kind: 'center', text: line.t ?? 'Scan to review us', align: line.a }] : []
    case 'thanks':
      return words(line.t ?? ((seller?.footer ?? '').trim() || footer))
    case 'rule':
      return [{ kind: 'rule' }]
    default:
      return words(line.t)
  }
}

/**
 * What each line of the design prints, in order. A dividing line with nothing
 * between it and the one before is left out.
 */
export function billParts(design: BillDesignLine[], order: Order, shop: ShopInfo, footer: string): Line[][] {
  let last: Line | undefined
  return design.map((line) => {
    let part = designLines(line, order, shop, footer)
    if (part[0]?.kind === 'rule' && (last?.kind === 'rule' || !last)) part = part.slice(1)
    last = part.at(-1) ?? last
    return part
  })
}

/**
 * The customer's bill as a proper invoice, laid out the shop's way (the
 * standard way until it saves its own): who issued it, the bill's details, an
 * item table (item, qty, rate, amount), the tax and totals, how it was paid.
 */
export function billLines(order: Order, shop: ShopInfo, footer: string): Line[] {
  return [
    ...billParts(shop.design?.lines ?? STANDARD_LINES, order, shop, footer).flat(),
    { kind: 'center', text: 'Powered by Listee', dim: true },
    { kind: 'gap' },
  ]
}

/**
 * The kitchen's ticket — no prices. What the cook acts on is big and dark
 * (token, table, dishes, notes); who/when is printed light for reference.
 */
export function kotLines(order: Order): Line[] {
  const where = order.tableLabel ? `TABLE ${order.tableLabel}${order.tableTag ? ` · ${order.tableTag.toUpperCase()}` : ''}` : (order.serviceLabel ?? '').toUpperCase()
  const count = order.items.reduce((s, i) => s + i.quantity, 0)
  const lines: Line[] = [
    { kind: 'center', text: 'KOT 1', bold: true },
    { kind: 'center', text: `#${order.token}${order.serial ? `  ·  No. ${order.serial}` : ''}`, mid: true, bold: true },
    { kind: 'center', text: where, mid: true, bold: true },
  ]
  if (order.tableLabel) lines.push({ kind: 'center', text: order.serviceLabel, dim: true })
  if (order.readyBy) {
    const mins = order.prepMinutes ? ` (${order.prepMinutes} min)` : ''
    lines.push({ kind: 'center', text: `READY BY ${clock(order.readyBy)}${mins}`, bold: true })
  }
  if (order.pickupAt) lines.push({ kind: 'center', text: `Customer picks up ${clock(order.pickupAt)}`, bold: true })
  lines.push({ kind: 'center', text: when(order), bold: true })
  // Who took it, so the kitchen knows whom to call.
  if (order.createdBy) lines.push({ kind: 'center', text: `Order by ${order.createdBy}`, dim: true })
  if (order.customerName) lines.push({ kind: 'center', text: `For ${order.customerName}`, dim: true })
  lines.push({ kind: 'rule' })
  for (const item of order.items) {
    lines.push({ kind: 'text', text: `${item.quantity} x ${item.name}`, bold: true })
    if (item.addons?.length) lines.push({ kind: 'text', text: `   + ${item.addons.join(', ')}`, bold: true })
    // The dish's own note, loud: "less spicy", "Jain".
    if (item.note) lines.push({ kind: 'text', text: `   >> ${item.note.toUpperCase()}`, bold: true })
  }
  lines.push({ kind: 'rule' }, { kind: 'row', left: `${count} ${count === 1 ? 'item' : 'items'}`, right: order.paymentLabel ? 'Paid' : '', dim: true })
  if (order.note) lines.push({ kind: 'rule' }, { kind: 'text', text: `NOTE: ${order.note}`, bold: true })
  lines.push({ kind: 'gap' })
  return lines
}

/**
 * A ticket for just what was added to an order the kitchen already has (the
 * customer ordered more, or the shop added items).
 */
export function kotAddedLines(order: Order): Line[] {
  const where = order.tableLabel ? `TABLE ${order.tableLabel}${order.tableTag ? ` · ${order.tableTag.toUpperCase()}` : ''}` : (order.serviceLabel ?? '').toUpperCase()
  // The newest KOT's own lines when the bill has KOT numbers; else what changed.
  const kot = order.kotCount ?? 0
  const fresh = kot > 1 ? order.items.filter((i) => i.kotNo === kot) : []
  const added = fresh.length
    ? fresh.map((i) => ({ name: i.name, addons: i.addons, note: i.note, quantity: i.quantity }))
    : (order.kitchenChanges ?? []).filter((c) => c.quantity !== 0)
  const at = fresh[0]?.addedAt ?? order.kitchenUpdatedAt ?? null
  const lines: Line[] = [
    { kind: 'center', text: kot > 1 ? `KOT ${kot} · ADDED` : 'KOT · ADDED', bold: true },
    { kind: 'center', text: `#${order.token}${order.serial ? `  ·  No. ${order.serial}` : ''}`, mid: true, bold: true },
    { kind: 'center', text: where, mid: true, bold: true },
    { kind: 'center', text: when({ ...order, placedAt: at, createdAt: null }), bold: true },
    { kind: 'rule' },
  ]
  for (const c of added) {
    lines.push({ kind: 'text', text: c.quantity > 0 ? `+ ${c.quantity} x ${c.name}` : `REMOVE ${-c.quantity} x ${c.name}`, bold: true })
    if (c.addons?.length) lines.push({ kind: 'text', text: `   + ${c.addons.join(', ')}`, bold: true })
    if (c.note) lines.push({ kind: 'text', text: `   >> ${c.note.toUpperCase()}`, bold: true })
  }
  lines.push({ kind: 'rule' }, { kind: 'gap' })
  return lines
}

/**
 * CANCEL KOT: food taken off after the kitchen had it — all that still waits
 * for its ticket (else the latest batch), with the KOT it came in and the reason.
 */
export function kotCancelLines(order: Order): Line[] {
  const where = order.tableLabel ? `TABLE ${order.tableLabel}${order.tableTag ? ` · ${order.tableTag.toUpperCase()}` : ''}` : (order.serviceLabel ?? '').toUpperCase()
  const all = order.cancelledItems ?? []
  const last = all.reduce((m, c) => (c.at > m ? c.at : m), '')
  const waiting = all.filter((c) => c.kot === 'ask')
  const batch = waiting.length ? waiting : all.filter((c) => c.at === last)
  const lines: Line[] = [
    { kind: 'center', text: '*** CANCEL KOT ***', bold: true, mid: true },
    { kind: 'center', text: `#${order.token}${order.serial ? `  ·  No. ${order.serial}` : ''}`, mid: true, bold: true },
    { kind: 'center', text: where, mid: true, bold: true },
    { kind: 'center', text: when({ ...order, placedAt: last || null, createdAt: null }), bold: true },
    { kind: 'rule' },
  ]
  for (const c of batch) {
    lines.push({ kind: 'text', text: `X ${c.quantity} x ${c.name}`, bold: true })
    lines.push({ kind: 'text', text: `   from KOT ${c.kotNo}${c.reason ? ` · ${c.reason}` : ''}`, bold: true })
  }
  if (batch[0]?.by) lines.push({ kind: 'center', text: `Cancelled by ${batch[0].by}`, dim: true })
  lines.push({ kind: 'rule' }, { kind: 'center', text: 'DO NOT MAKE', bold: true }, { kind: 'gap' })
  return lines
}

/* ---------------------------------------------------- browser printing -- */

/** What the printer can actually reach on each paper (the rest is margin). */
export const PRINTABLE_MM: Record<PaperWidth, number> = { 58: 48, 80: 72 }

const esc = (s: string) => s.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!)

/** Times the normal QR's side. */
const QR_SIZE: Record<LineSize, number> = { 1: 0.75, 2: 1, 3: 1.25 }
const side = (align?: LineAlign) => (align === 'L' ? ' al' : align === 'R' ? ' ar' : '')

/** One line of a slip as HTML, drawn by receiptCss. */
export function lineHtml(l: Line, paper: PaperWidth): string {
  switch (l.kind) {
    case 'center':
      return `<p class="c${side(l.align)}${l.size ? ` z${l.size}` : l.big ? ' big' : l.mid ? ' mid' : ''}${l.bold ? ' b' : ''}${l.dim ? ' dim' : ''}">${esc(l.text)}</p>`
    case 'row':
      return `<p class="row${l.bold ? ' b tot' : ''}${l.dim ? ' dim' : ''}"><span>${esc(l.left)}</span><span>${esc(l.right)}</span></p>`
    case 'text':
      return `<p class="${l.bold ? 'b' : ''}${l.big ? ' big' : ''}${l.dim ? ' dim' : ''}">${esc(l.text)}</p>`
    case 'item': {
      // 58 mm is too narrow for four columns: the name gets its own line.
      if (paper === 58) {
        return l.head
          ? `<p class="row b"><span>${esc(l.name)} (${esc(itemSum(l))})</span><span>${esc(l.amount)}</span></p>`
          : `<p>${esc(l.name)}</p><p class="row"><span class="ind">${esc(itemSum(l))}</span><span>${esc(l.amount)}</span></p>`
      }
      const rate = l.noRate ? '' : `<span>${esc(l.rate)}</span>`
      return `<p class="it${l.noRate ? ' nr' : ''}${l.head ? ' b' : ''}"><span>${esc(l.name)}</span><span>${esc(l.qty)}</span>${rate}<span>${esc(l.amount)}</span></p>`
    }
    case 'sub':
      return `<p class="sub${l.bold ? ' b' : ''}">${esc(l.text)}</p>`
    case 'rule':
      return l.solid ? '<hr class="solid">' : '<hr>'
    case 'gap':
      return '<p class="gap"></p>'
    case 'qr':
      return `<div class="qr${side(l.align)} q${l.size ?? 2}">${qrSvg(l.data, 168)}</div>`
    case 'logo':
      return `<div class="logo${side(l.align)}"><img alt="" src="${logoUrl(l.logo, l.size)}" class="l${l.size}" style="--dots:${logoDots(l.logo, l.size).w}"></div>`
  }
}

/** "2 x 120", or "Qty 2" on a bill without rates. */
const itemSum = (l: Extract<Line, { kind: 'item' }>) => (l.noRate ? (l.head ? l.qty : `x ${l.qty}`) : `${l.qty} x ${l.rate}`)

/** The look of a slip: `scope` keeps it to one part of a page, `scale` enlarges it on screen. */
export function receiptCss(scope = '', scale = 1): string {
  const px = (n: number) => `${+(n * scale).toFixed(3)}px`
  const mm = (n: number) => `${+(n * scale).toFixed(3)}mm`
  // Rate and amount columns sized for "1234.00"; the item name takes the rest and wraps.
  const rules: [string, string][] = [
    ['p', 'margin: 0; overflow-wrap: anywhere'],
    ['.c', 'text-align: center'],
    ['.b', 'font-weight: 700'],
    ['.big', `font-size: ${px(14)}; line-height: 1.3`],
    ['.mid', `font-size: ${px(12.5)}; line-height: 1.3`],
    ['.z2', `font-size: ${px(15)}; line-height: 1.3`],
    ['.z3', `font-size: ${px(20)}; line-height: 1.25`],
    ['.dim', `color: #444; font-size: ${px(10)}`],
    ['.row', `display: flex; justify-content: space-between; gap: ${mm(2)}`],
    ['.row span:first-child', 'min-width: 0'],
    ['.row span:last-child', 'white-space: nowrap; text-align: right'],
    ['.tot', `font-size: ${px(13)}`],
    ['.it', `display: grid; grid-template-columns: 1fr 4ch 8ch 9ch; column-gap: ${mm(1.5)}; align-items: start`],
    ['.nr', 'grid-template-columns: 1fr 4ch 9ch'],
    ['.it span', 'min-width: 0'],
    ['.it span:not(:first-child)', 'text-align: right; white-space: nowrap'],
    ['.ind', 'padding-left: 2ch'],
    ['.sub', `padding-left: 2ch; color: #222; font-size: ${px(10)}`],
    ['.gap', `height: ${mm(4)}`],
    ['.qr', `display: flex; justify-content: center; margin: ${mm(2)} 0`],
    ...([1, 2, 3] as const).map((z): [string, string] => [`.q${z} svg`, `width: ${mm(32 * QR_SIZE[z])}; height: ${mm(32 * QR_SIZE[z])}`]),
    ['.logo', `display: flex; justify-content: center; margin-bottom: ${mm(1)}`],
    ['.logo img', `display: block; width: calc(var(--dots) * ${mm(1 / DOTS_PER_MM)}); height: auto; image-rendering: pixelated`],
    ['.al', 'text-align: left; justify-content: flex-start'],
    ['.ar', 'text-align: right; justify-content: flex-end'],
    ['hr', `border: 0; border-top: 1px dashed #000; margin: ${mm(1.5)} 0`],
    ['hr.solid', 'border-top-style: solid'],
  ]
  return rules.map(([sel, look]) => `${scope} ${sel} { ${look} }`.trim()).join('\n')
}

/** What the slip's letters are set in. */
export const RECEIPT_FONT = "ui-monospace, Menlo, Consolas, 'Courier New', monospace"

export function receiptHtml(pages: Line[][], paper: PaperWidth): string {
  const body = pages.map((lines, i) => `<section style="page: p${i}">${lines.map((l) => lineHtml(l, paper)).join('')}</section>`).join('')
  const margin = (paper - PRINTABLE_MM[paper]) / 2
  return `<!doctype html><html><head><meta charset="utf-8"><title>Bill</title><style>
@page { size: ${paper}mm 200mm; margin: 0 }
* { box-sizing: border-box }
html, body { margin: 0; padding: 0; width: ${paper}mm; background: #fff }
body { font: 11px/1.4 ${RECEIPT_FONT}; color: #000; -webkit-print-color-adjust: exact; print-color-adjust: exact }
section { width: ${paper}mm; padding: 3mm ${margin}mm 4mm; break-after: page; overflow: hidden }
section:last-child { break-after: auto }
${receiptCss()}
</style></head><body>${body}</body></html>`
}

/**
 * Each receipt's page as tall as the receipt itself (named pages), so the
 * print preview and the paper show the whole bill on one strip -- never cut
 * off at a default page height, never a long blank tail. A page wider than it
 * is tall counts as landscape and thermal printers turn it sideways, so a very
 * short ticket is kept just taller than the paper is wide.
 */
function fitPages(doc: Document, paper: PaperWidth): void {
  const mmPerPx = 25.4 / 96
  const rules = Array.from(doc.querySelectorAll('section')).map((section, i) => {
    const mm = Math.ceil(section.getBoundingClientRect().height * mmPerPx) + 2
    return `@page p${i} { size: ${paper}mm ${Math.max(paper + 1, mm)}mm; margin: 0 }`
  })
  const style = doc.createElement('style')
  style.textContent = rules.join('\n')
  doc.head.appendChild(style)
}

/** Opens the print dialog with the receipts, in a hidden frame. */
export function printInBrowser(pages: Line[][], paper: PaperWidth): void {
  printSlips(receiptHtml(pages, paper), paper)
}

/**
 * Prints a page of slips: each <section style="page: p0"> (p1, p2…) gets a
 * strip of its own, as long as it needs.
 */
export function printSlips(html: string, paper: PaperWidth): void {
  const frame = document.createElement('iframe')
  frame.setAttribute('aria-hidden', 'true')
  Object.assign(frame.style, { position: 'fixed', right: '0', bottom: '0', width: '0', height: '0', border: '0' })
  document.body.appendChild(frame)
  const doc = frame.contentDocument
  if (!doc) return
  // Laid out at the paper's real width, so the measured heights are right.
  Object.assign(frame.style, { left: '-10000px', right: 'auto', width: `${paper}mm`, height: '10px' })
  doc.open()
  doc.write(html)
  doc.close()
  const done = () => setTimeout(() => frame.remove(), 1000)
  frame.contentWindow?.addEventListener('afterprint', done)
  setTimeout(() => {
    fitPages(doc, paper)
    frame.contentWindow?.focus()
    frame.contentWindow?.print()
    done()
  }, 150)
}

/* ------------------------------------------------- ESC/POS + Bluetooth -- */

/**
 * ESC/POS bytes for the lines. The printer's own letters are plain English
 * only: lines in Hindi and other scripts go as pictures.
 */
/** Letters left empty at each side, so nothing touches the paper's edge or falls off a roll that sits a little crooked. */
const EDGE: Record<PaperWidth, number> = { 58: 1, 80: 2 }
/** Dots of one letter. */
const LETTER = 12

export function escPos(pages: Line[][], paper: PaperWidth): Uint8Array {
  const edge = EDGE[paper]
  const cols = dotsOf(paper) / LETTER - 2 * edge
  const out: number[] = []
  const ascii = (s: string) =>
    s.replace(/₹/g, 'Rs').replace(/[–—·]/g, '-').replace(/×/g, 'x').replace(/[“”]/g, '"').replace(/[‘’]/g, "'").replace(/[^\x20-\x7e]/g, '')
  // The printer centres a centred line itself: only the others start with the gap.
  const write = (s: string, start = ' '.repeat(edge)) => {
    for (const ch of start + ascii(s)) out.push(ch.charCodeAt(0))
    out.push(0x0a)
  }
  const cmd = (...b: number[]) => {
    for (const x of b) out.push(x)
  }
  const wrap = (s: string, width: number) => wrapWords(ascii(s).trimEnd(), (t) => t.length <= width)
  /** Draws a line the printer has no letters for. False: print it as text. */
  const drawn = (text: string, opts: { bold?: boolean; center?: boolean; end?: boolean; large?: boolean; huge?: boolean; right?: string } = {}) => {
    const picture = needsDrawing(text) ? drawText(text, { dots: dotsOf(paper), edge: edge * LETTER, ...opts }) : null
    if (picture) cmd(...picture)
    return picture !== null
  }

  cmd(0x1b, 0x40) // initialise
  for (const lines of pages) {
    for (const l of lines) {
      cmd(0x1b, 0x45, 'bold' in l && l.bold ? 1 : 0)
      switch (l.kind) {
        case 'center':
          {
            // big: double width + height; mid: double height only (full width).
            const big = l.big || l.size === 3
            const tall = l.mid || l.size === 2
            const align = l.align ?? 'C'
            if (drawn(l.text, { bold: l.bold, center: align === 'C', end: align === 'R', large: l.big || tall, huge: l.size === 3 })) break
            cmd(0x1b, 0x61, align === 'C' ? 1 : 0)
            cmd(0x1d, 0x21, big ? 0x11 : tall ? 0x01 : 0x00)
            const width = big ? cols / 2 : cols
            const gap = ' '.repeat(big ? Math.ceil(edge / 2) : edge)
            for (const part of wrap(l.text, width)) {
              if (align === 'C') write(part, '')
              else write(align === 'R' ? part.padStart(width) : part, gap)
            }
            cmd(0x1d, 0x21, 0x00)
            cmd(0x1b, 0x61, 0)
          }
          break
        case 'row': {
          if (drawn(l.left, { bold: l.bold, right: l.right })) break
          const right = ascii(l.right)
          const room = Math.max(4, cols - right.length - 1)
          const left = wrap(l.left, room)
          left.forEach((part, i) => write(i === left.length - 1 ? part.padEnd(cols - right.length) + right : part))
          break
        }
        case 'text':
          if (drawn(l.text, { bold: l.bold, large: l.big })) break
          // Big text is double height only, so a dish name keeps its full width.
          cmd(0x1d, 0x21, l.big ? 0x01 : 0x00)
          for (const part of wrap(l.text, cols)) write(part)
          cmd(0x1d, 0x21, 0x00)
          break
        case 'rule':
          write((l.solid ? '=' : '-').repeat(cols))
          break
        case 'item': {
          // 80 mm: one row in columns. 58 mm: the name on its own line, then
          // qty x rate and the amount, so nothing is squeezed or cut.
          const qty = ascii(l.qty)
          const rate = ascii(l.rate)
          const amount = ascii(l.amount)
          if (l.head && paper === 58) {
            write(ascii(`${l.name} (${itemSum(l)})`).padEnd(cols - amount.length) + amount)
          } else if (paper === 80) {
            const nums = qty.padStart(4) + (l.noRate ? '' : rate.padStart(9)) + amount.padStart(10)
            const room = cols - nums.length
            if (drawn(l.name)) {
              write(' '.repeat(room) + nums)
              break
            }
            const name = wrap(l.name, room)
            name.forEach((part, i) => write(i === 0 ? part.padEnd(room) + nums : part))
          } else {
            if (!drawn(l.name)) for (const part of wrap(l.name, cols)) write(part)
            const left = `  ${ascii(itemSum(l))}`
            write(left + amount.padStart(cols - left.length))
          }
          break
        }
        case 'sub':
          if (drawn(`  ${l.text}`)) break
          for (const part of wrap(`  ${l.text}`, cols)) write(part)
          break
        case 'gap':
          write('', '')
          break
        case 'qr':
          cmd(...rasterQr(l.data, paper, edge * LETTER, l.size, l.align))
          break
        case 'logo':
          out.push(...logoRaster(l.logo, l.size, l.align, dotsOf(paper), edge * LETTER))
          break
      }
    }
    cmd(0x1b, 0x45, 0)
    cmd(0x1b, 0x64, 3) // feed 3 lines
    cmd(0x1d, 0x56, 0x42, 0x00) // cut (ignored by printers without a cutter)
  }
  return new Uint8Array(out)
}

/** Dots across the part of the paper the printer reaches. */
const dotsOf = (paper: PaperWidth) => (paper === 80 ? 576 : 384)

/**
 * A small slip to find the paper's width: one line as wide as 3 inch paper.
 * On 2 inch paper it breaks, so START and END land apart (or END is missing).
 */
export function widthCheckBytes(): Uint8Array {
  const line = `START${'-'.repeat(40)}END`
  const text = `PAPER CHECK\n\n${line}\n\nSTART and END on one line?\nYes = 3 inch, No = 2 inch\n`
  return new Uint8Array([0x1b, 0x40, ...new TextEncoder().encode(text), 0x1b, 0x64, 3, 0x1d, 0x56, 0x42, 0x00])
}

/**
 * A QR as a centred raster image (GS v 0): every thermal printer prints those,
 * unlike the QR command cheap ones lack.
 */
function rasterQr(data: string, paper: PaperWidth, edge: number, size: LineSize = 2, align: LineAlign = 'C'): number[] {
  const m = qrModules(data)
  const n = m.length
  const dots = dotsOf(paper)
  const scale = Math.min(size === 3 ? 12 : 10, Math.max(3, Math.floor(((paper === 80 ? 360 : 260) * QR_SIZE[size]) / n)))
  const widthBytes = dots / 8
  const side = n * scale
  const left = align === 'L' ? edge : align === 'R' ? dots - edge - side : Math.floor((dots - side) / 2)
  const top = 4 * scale
  const height = side + 2 * top
  const raster = new Array<number>(widthBytes * height).fill(0)
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (!m[r][c]) continue
      for (let dy = 0; dy < scale; dy++) {
        const row = (top + r * scale + dy) * widthBytes
        for (let dx = 0; dx < scale; dx++) {
          const x = left + c * scale + dx
          raster[row + (x >> 3)] |= 0x80 >> (x & 7)
        }
      }
    }
  }
  return rasterCommand(widthBytes, height, raster)
}

/** Services common BLE receipt printers expose a write characteristic on. */
const PRINTER_SERVICES = [
  0x18f0,
  0xff00,
  0xffe0,
  'e7810a71-73ae-499d-8c15-faa9aef0c3f2',
  '49535343-fe7d-4ae5-8fa9-9fafd205e455',
]

interface BleWriter {
  id: string
  name: string
  write: (bytes: Uint8Array) => Promise<void>
}

// Web Bluetooth types are not in the default DOM lib.
/* eslint-disable @typescript-eslint/no-explicit-any */
type BtDevice = any
const bt = () =>
  (navigator as unknown as {
    bluetooth: { requestDevice: (o: unknown) => Promise<BtDevice>; getDevices?: () => Promise<BtDevice[]> }
  }).bluetooth
/* eslint-enable @typescript-eslint/no-explicit-any */

let connected: BleWriter | null = null
let device: BtDevice | null = null
const listeners = new Set<() => void>()
const changed = () => listeners.forEach((fn) => fn())

/** Called whenever the Bluetooth printer connects or drops. Returns the unsubscribe. */
export function onPrinterChange(fn: () => void): () => void {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function bluetoothSupported(): boolean {
  return typeof navigator !== 'undefined' && 'bluetooth' in navigator
}

export function connectedPrinterName(): string | null {
  return connected?.name ?? null
}

/** Opens the printer's link and finds the channel it takes print bytes on. */
async function attach(dev: BtDevice): Promise<BleWriter> {
  const server = await dev.gatt.connect()
  for (const uuid of PRINTER_SERVICES) {
    try {
      const service = await server.getPrimaryService(uuid)
      for (const ch of await service.getCharacteristics()) {
        if (ch.properties.write || ch.properties.writeWithoutResponse) {
          if (device !== dev) {
            dev.addEventListener('gattserverdisconnected', () => {
              if (device === dev) {
                connected = null
                changed()
              }
            })
          }
          device = dev
          connected = {
            id: dev.id,
            name: dev.name || 'Bluetooth printer',
            write: async (bytes) => {
              // Small chunks: most printers take 20–180 bytes per write.
              for (let i = 0; i < bytes.length; i += 100) {
                const chunk = bytes.slice(i, i + 100)
                if (ch.properties.writeWithoutResponse) await ch.writeValueWithoutResponse(chunk)
                else await ch.writeValue(chunk)
              }
            },
          }
          changed()
          return connected
        }
      }
    } catch {
      // Not this service; try the next.
    }
  }
  server.disconnect()
  throw new Error('This device did not offer a way to print. Pick the printer, or use “Browser print”.')
}

/**
 * Asks the browser to show nearby Bluetooth devices by name; the one picked
 * becomes this device's printer. Returns its name and id, to be saved.
 */
export async function connectBluetoothPrinter(): Promise<{ name: string; id: string }> {
  const dev = await bt().requestDevice({ acceptAllDevices: true, optionalServices: PRINTER_SERVICES })
  const w = await attach(dev)
  return { name: w.name, id: w.id }
}

/**
 * Connects again to the printer this browser already knows, without the
 * picker — after a page reload, or when the printer was switched off and on.
 * Returns false when it cannot (printer off or far, or the browser forgets
 * devices between visits): then Connect opens the picker again.
 */
export async function reconnectBluetoothPrinter(id: string | null | undefined): Promise<boolean> {
  if (connected) return true
  if (!bluetoothSupported() || !id) return false
  try {
    const known =
      device?.id === id ? [device] : ((await bt().getDevices?.()) ?? []).filter((d: BtDevice) => d.id === id)
    if (!known.length) return false
    await attach(known[0])
    return true
  } catch {
    return false
  }
}

/** Drops the link to the printer (Forget). */
export function disconnectBluetoothPrinter(): void {
  const dev = device
  device = null
  connected = null
  try {
    dev?.gatt?.disconnect()
  } catch {
    // Already gone.
  }
  changed()
}

/** Sends bytes to the saved Bluetooth printer. Throws with a message to show. */
async function sendBluetooth(bytes: Uint8Array, settings: PrinterSettings): Promise<void> {
  if (!connected) await reconnectBluetoothPrinter(settings.btId)
  if (!connected) {
    throw new Error(
      settings.btName
        ? `Printer “${settings.btName}” is not connected. Turn it on, then Printer → Connect.`
        : 'Connect your Bluetooth printer first (Printer → Connect).',
    )
  }
  await connected.write(bytes)
}

/** Sends bytes straight to the saved printer, no print window. Throws with a message to show. */
async function sendStraight(bytes: Uint8Array, settings: PrinterSettings): Promise<void> {
  if (settings.mode === 'bluetooth') return sendBluetooth(bytes, settings)
  if (!settings.usbName) throw new Error('Pick your printer first (Settings → Printer).')
  return listeePrint(bytes, settings.usbName)
}

/** Prints the paper check on the saved USB or Bluetooth printer. Throws with a message to show. */
export function printWidthCheck(settings: PrinterSettings): Promise<void> {
  return sendStraight(widthCheckBytes(), settings)
}

/** Prints with the device's chosen method. Throws with a message to show. */
export async function printPages(pages: Line[][], settings: PrinterSettings): Promise<void> {
  if (settings.mode !== 'browser') {
    await sendStraight(escPos(pages, settings.paper), settings)
    return
  }
  printInBrowser(pages, settings.paper)
}

export type PrintWhat = 'bill' | 'kot' | 'both' | 'kot-added' | 'kot-cancel'

/** The bill (and KOT when switched on) for one order. */
export function orderPages(
  order: Order,
  shop: ShopInfo,
  settings: PrinterSettings,
  what: PrintWhat = 'bill',
): Line[][] {
  if (what === 'kot-added') return [kotAddedLines(order)]
  if (what === 'kot-cancel') return [kotCancelLines(order)]
  const pages: Line[][] = []
  if (what !== 'kot') pages.push(billLines(order, shop, settings.footer))
  if (what === 'kot' || (what === 'both' && settings.kot)) pages.push(kotLines(order))
  return pages
}
