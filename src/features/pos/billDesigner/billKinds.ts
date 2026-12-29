import { ROUTES } from '@/constants/routes'
import { gstOn } from '@/features/owner/gst'
import type { Order } from '@/features/owner/orderTypes'
import type { OwnerBusiness } from '@/features/owner/types'
import { billLine, STANDARD_LINES, type BillDesignLine, type BillLineKind } from '../billDesign'
import type { BillingSettings } from '../upi'

/** How each line is named and explained to the shop. */
export interface KindInfo {
  name: string
  /** In the "Add to the bill" list. */
  about: string
  /** Why it cannot be taken off. */
  stays?: string
  /** The shop may type its own words. */
  words?: boolean
  /** Shown in the words box, and on the bill's preview while a line that needs words has none. */
  example?: string
  /** Nothing prints until the shop has typed something (or picked a picture). */
  needs?: string
  letters?: boolean
  sizes?: boolean
  sides?: boolean
  /** As many as the shop likes. */
  many?: boolean
  options?: Record<string, string>
  /** Its value is kept on another page. */
  from?: { to: string; label: string }
}

const TEXT = { words: true, letters: true, sizes: true, sides: true }
const LOOK = { letters: true, sizes: true, sides: true }
const GST_PAGE = { to: ROUTES.owner.gst, label: 'Change it on the GST page' }

export const KINDS: Record<BillLineKind, KindInfo> = {
  logo: { name: 'Logo', about: 'Your shop picture, in black', needs: 'Add your logo', sizes: true, sides: true },
  name: { name: 'Shop name', about: 'The name on top', stays: 'Your shop name always stays on the bill. You can move it and write it your way.', ...TEXT },
  legal: { name: 'Legal name', about: 'As on your GST certificate', stays: 'This is the name on your GST certificate. A GST bill needs it, so it can be moved but not taken off.', from: GST_PAGE, ...LOOK },
  second: { name: 'Second name line', about: 'Franchise by, a unit of, since', needs: 'Franchise by …', example: 'Franchise by Food of India', ...TEXT },
  address: { name: 'Address', about: 'Where the shop is', ...TEXT },
  phone: { name: 'Mobile number', about: 'For orders and questions', ...TEXT },
  gst: { name: 'GST number', about: 'Your GSTIN', stays: 'A GST bill needs this number. Put it at the top or the bottom, but it stays on.', from: GST_PAGE, ...LOOK },
  fssai: { name: 'FSSAI number', about: 'Your food licence', stays: 'Food shops need this number on the bill. You can move it, but it stays on.', from: GST_PAGE, ...LOOK },
  title: { name: 'Tax invoice heading', about: 'On GST bills', stays: 'A GST bill needs this heading. You can move it, but it stays on.', ...LOOK },
  info: {
    name: 'Bill details',
    about: 'Number, date and table',
    stays: 'The bill number and date always print, and the address on a home delivery.',
    options: { type: 'Dine-in, pickup or table', cust: 'Customer name and mobile', by: 'Order taken by' },
  },
  items: {
    name: 'Items and total',
    about: 'What was bought',
    stays: 'Items, tax and total stay together so the bill always adds up. Move other lines above or below.',
    options: { rate: 'Rate of each item', extra: 'Add-ons and notes', count: 'Number of items' },
  },
  upi: { name: 'Pay by UPI QR', about: 'Only on bills not paid yet', words: true, example: 'SCAN & PAY BY UPI', sizes: true, sides: true, from: { to: ROUTES.owner.settingsOrders, label: 'UPI ID and QR on or off' } },
  offer: { name: 'Offer line', about: 'Bring them back next time', needs: 'Your offer here', example: 'Show this bill for 10% off next time', ...TEXT },
  wifi: { name: 'Wi-Fi', about: 'Name and password for guests', needs: 'Wi-Fi name and password', example: 'Wi-Fi: Cafe Guest / password', ...TEXT },
  social: { name: 'Instagram or website', about: 'So they can follow you', needs: 'Your Instagram or website', example: 'Instagram: @yourshop', ...TEXT },
  review: { name: 'Review QR', about: 'Scan to leave a review', words: true, example: 'Scan to review us', sizes: true, sides: true },
  thanks: { name: 'Thank you message', about: 'The last words on the bill', example: 'Thank you! Visit again', ...TEXT },
  rule: { name: 'Dividing line', about: 'A dashed line between parts', many: true },
  own: { name: 'Your own line', about: 'Write anything', needs: 'Write your line', example: 'No refund on food once served', many: true, ...TEXT },
}

/** The order the "Add" list is in, most asked for first. */
export const ADD_ORDER: BillLineKind[] = ['own', 'second', 'logo', 'phone', 'address', 'offer', 'wifi', 'social', 'review', 'upi', 'thanks', 'rule']

/** Where a new line goes: before the first line that usually comes after it. */
const USUAL: BillLineKind[] = ['logo', 'name', 'legal', 'second', 'address', 'phone', 'gst', 'fssai', 'title', 'info', 'items', 'upi', 'offer', 'review', 'wifi', 'social', 'own', 'thanks']

export function placeFor(k: BillLineKind, lines: { k: BillLineKind }[], after: number): number {
  // Lines the shop may have many of go right after the one it is on.
  if (KINDS[k].many && after >= 0) return after + 1
  // The franchise line belongs under the shop name, wherever that is.
  if (k === 'second') return lines.findIndex((l) => l.k === 'name') + 1
  const later = USUAL.slice(USUAL.indexOf(k) + 1)
  const at = lines.findIndex((l) => l.k !== 'own' && later.includes(l.k))
  return at < 0 ? lines.length : at
}

export interface Layout {
  id: string
  name: string
  about: string
  lines: BillDesignLine[]
}

const row = (...kinds: (BillLineKind | BillDesignLine)[]) => kinds.map((k) => (typeof k === 'string' ? billLine(k) : k))

export const LAYOUTS: Layout[] = [
  { id: 'standard', name: 'Standard', about: 'Shop details on top', lines: STANDARD_LINES },
  {
    id: 'franchise',
    name: 'Franchise',
    about: 'Your name, then the brand',
    lines: row('logo', 'name', 'second', 'rule', 'title', 'info', 'items', 'rule', 'upi', 'rule', 'thanks', 'rule', 'legal', 'address', 'phone', 'gst', 'fssai'),
  },
  {
    id: 'return',
    name: 'Bring them back',
    about: 'Offer, Wi-Fi and review QR',
    lines: row('logo', 'name', 'legal', 'address', 'phone', 'gst', 'title', 'rule', 'info', 'items', 'rule', 'upi', 'rule', billLine('offer', { b: true }), 'review', 'wifi', 'social', 'thanks', 'fssai'),
  },
  {
    id: 'short',
    name: 'Short bill',
    about: 'Saves paper',
    lines: row(
      billLine('name', { z: 1 }), 'legal', 'phone', 'title', 'rule',
      billLine('info', { o: { type: true, cust: false, by: false } }),
      billLine('items', { o: { rate: false, extra: false, count: false } }),
      'rule', billLine('upi', { z: 1 }), 'rule', 'gst', 'fssai',
    ),
  },
]

/** The layout with the words the shop already typed kept in their lines. */
export function fillLayout(layout: Layout, now: BillDesignLine[]): BillDesignLine[] {
  return layout.lines.map((l) => {
    const had = now.find((n) => n.k === l.k)
    return had ? { ...l, t: had.t, ...(l.k === 'review' && { u: had.u }) } : { ...l }
  })
}

const PRICES = [
  { name: 'Paneer Kathi Roll', unitPrice: 120, quantity: 2, addons: ['Extra cheese'] },
  { name: 'Masala Fries', unitPrice: 90, quantity: 1, note: 'Less spicy' },
  { name: 'Cold Coffee', unitPrice: 80, quantity: 2 },
]

/** A made-up order with the shop's real details, for the preview and a test print. */
export function sampleOrder(shop: OwnerBusiness, billing: BillingSettings, paid: boolean): Order {
  const subtotal = PRICES.reduce((sum, p) => sum + p.unitPrice * p.quantity, 0)
  const gst = billing.gstEnabled && billing.available && billing.gstin
  const rate = gst ? billing.defaultTaxRate : 0
  const tax = gstOn(subtotal, rate, billing.pricesIncludeTax)
  const total = Math.round(tax.total)
  return {
    id: 'sample',
    token: '48',
    serial: 48,
    invoiceNo: gst && paid ? `${billing.invoicePrefix ?? 'INV'}/0148` : null,
    status: paid ? 'paid' : 'confirmed',
    serviceType: 'dine_in',
    serviceLabel: 'Dine-in',
    tableLabel: '4',
    customerName: 'Sample customer',
    createdBy: shop.ownerName,
    paymentMethod: null,
    paymentLabel: paid ? 'Cash' : null,
    serviceAddress: null,
    subtotal,
    coinsUsed: 0,
    coinDiscount: 0,
    deliveryFee: 0,
    tax: rate
      ? {
          mode: billing.pricesIncludeTax ? 'inclusive' : 'exclusive',
          taxable: tax.before,
          cgst: tax.cgst,
          sgst: tax.sgst,
          total: tax.cgst + tax.sgst,
          serviceCharge: 0,
          serviceChargePercent: 0,
          roundOff: Math.round((total - tax.total) * 100) / 100,
          rates: [{ rate, taxable: tax.before, tax: tax.cgst + tax.sgst }],
        }
      : null,
    // As on real bills: only one with GST carries its seller.
    seller: rate ? {
      name: shop.name,
      legalName: billing.legalName || shop.name,
      gstin: billing.gstin,
      fssai: billing.fssai,
      address: [shop.address, shop.city].filter(Boolean).join(', ') || null,
      phone: shop.phone,
      placeOfSupply: null,
      sac: '',
      footer: billing.billFooter ?? null,
      isTaxInvoice: true,
    } : undefined,
    total,
    amountDue: paid ? 0 : total,
    coinsEarned: 0,
    note: null,
    items: PRICES.map((p) => ({ ...p, itemType: 'product' as const, lineTotal: p.unitPrice * p.quantity })),
    placedAt: new Date().toISOString(),
    confirmedAt: null,
    paidAt: null,
    completedAt: null,
    createdAt: null,
  }
}
