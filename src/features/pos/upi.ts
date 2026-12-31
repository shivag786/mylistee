/**
 * Pay-by-UPI QR for unpaid bills: the shop's UPI ID (from billing settings)
 * turned into a `upi://pay` link any UPI app opens when the customer scans it.
 * The money goes straight to the shop; Listee is not in between.
 */
import QRCode from 'qrcode'
import { apiClient } from '@/services/apiClient'
import { useQuery } from '@tanstack/react-query'
import type { BillDesign } from './billDesign'

export interface UpiPayee {
  /** name@bank */
  vpa: string
  /** What the customer's UPI app shows. */
  name: string
  /** Put the bill amount in the QR. */
  withAmount: boolean
}

/** The part of `GET /business/billing` the web panel uses. */
export interface BillingSettings {
  /** GST billing is in the shop's plan. */
  available: boolean
  gstEnabled: boolean
  /** The owner has said whether the shop has a GST number. */
  gstAnswered: boolean
  gstin: string | null
  legalName: string | null
  fssai: string | null
  /** Menu prices already hold the GST. */
  pricesIncludeTax: boolean
  defaultTaxRate: number
  invoicePrefix: string | null
  /** The shop's own last words on the bill, over this device's. */
  billFooter?: string | null
  /** Changed only with the owner's login PIN: see SetUpiDialog. */
  upiId: string | null
  upiName: string | null
  upiQrOnBill: boolean
  upiQrWithAmount: boolean
  /** The shop's own bill layout; null (or absent on an older API) is the standard bill. */
  billDesign?: BillDesign | null
}

export const UPI_ID_PATTERN = /^[A-Za-z0-9._-]{2,256}@[A-Za-z][A-Za-z0-9.-]{1,64}$/

export function getBillingSettings(): Promise<BillingSettings> {
  return apiClient.get<BillingSettings>('business/billing')
}

/** The shop's billing settings (UPI ID, QR on bill), shared by the POS and Settings. */
export function usePosBilling() {
  return useQuery({ queryKey: ['pos-billing'], queryFn: () => getBillingSettings().catch(() => null), staleTime: 60_000 })
}

export function saveBillingSettings(values: Partial<BillingSettings>): Promise<BillingSettings> {
  return apiClient.put<BillingSettings>('business/billing', values)
}

/** Who the customer pays, or null when no UPI ID is saved. */
export function upiPayee(billing: BillingSettings | undefined, shopName: string): UpiPayee | null {
  if (!billing?.upiId) return null
  return { vpa: billing.upiId, name: billing.upiName?.trim() || shopName, withAmount: billing.upiQrWithAmount !== false }
}

/** Letters, digits and spaces only: some UPI apps refuse anything else. */
function plain(s: string, max: number): string {
  return s.replace(/[^A-Za-z0-9 ]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, max).trim()
}

export function upiPayLink(payee: UpiPayee, amount?: number, note?: string): string {
  const parts = [
    // The UPI ID goes in as it is: some apps don't read an encoded "@".
    `pa=${payee.vpa}`,
    `pn=${encodeURIComponent(plain(payee.name, 50))}`,
    ...(payee.withAmount && amount && amount > 0 ? [`am=${amount.toFixed(2)}`] : []),
    'cu=INR',
    ...(note?.trim() ? [`tn=${encodeURIComponent(plain(note, 40))}`] : []),
  ]
  return `upi://pay?${parts.join('&')}`
}

/** The QR's modules, row by row (true = dark). */
export function qrModules(text: string): boolean[][] {
  const { modules } = QRCode.create(text, { errorCorrectionLevel: 'M' })
  const rows: boolean[][] = []
  for (let r = 0; r < modules.size; r++) {
    const row: boolean[] = []
    for (let c = 0; c < modules.size; c++) row.push(Boolean(modules.get(r, c)))
    rows.push(row)
  }
  return rows
}

/** The QR as an SVG string with a quiet zone, `size` px square. */
export function qrSvg(text: string, size: number): string {
  const m = qrModules(text)
  const n = m.length + 8
  let path = ''
  m.forEach((row, r) =>
    row.forEach((dark, c) => {
      if (dark) path += `M${c + 4} ${r + 4}h1v1h-1z`
    }),
  )
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n} ${n}" width="${size}" height="${size}" shape-rendering="crispEdges"><rect width="${n}" height="${n}" fill="#fff"/><path d="${path}" fill="#000"/></svg>`
}
