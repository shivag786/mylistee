/**
 * The shop's own layout of its printed bill: lines from top to bottom, each
 * movable, with its words, size and side. Saved for the shop
 * (`PUT business/bill-design`), so every computer, printer and the vendor app
 * print the same bill. No design saved: the standard bill.
 */
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import type { BillLogo, LineAlign, LineSize } from './billLogo'
import type { OwnerBusiness } from '@/features/owner/types'
import type { ShopInfo } from './printing'
import { upiPayee, type BillingSettings } from './upi'

export type BillLineKind =
  | 'logo' | 'name' | 'legal' | 'second' | 'address' | 'phone' | 'gst' | 'fssai' | 'title' | 'info' | 'items'
  | 'upi' | 'offer' | 'wifi' | 'social' | 'review' | 'thanks' | 'rule' | 'own'

export interface BillDesignLine {
  k: BillLineKind
  /** The shop's own words; null uses its saved details. */
  t: string | null
  z: LineSize
  b: boolean
  a: LineAlign
  /** What shows inside the bill details and the items. */
  o?: Record<string, boolean>
  /** Where the review QR leads. */
  u?: string | null
}

export interface BillDesign {
  lines: BillDesignLine[]
  logo: BillLogo | null
}

/** The server's limits. */
export const MAX_LINES = 40
export const MAX_WORDS = 160

export const OPTIONS: Partial<Record<BillLineKind, string[]>> = {
  info: ['type', 'cust', 'by'],
  items: ['rate', 'extra', 'count'],
}

export function billLine(k: BillLineKind, more: Partial<BillDesignLine> = {}): BillDesignLine {
  const options = OPTIONS[k]
  return {
    k,
    t: null,
    z: k === 'name' || k === 'upi' || k === 'review' || k === 'logo' ? 2 : 1,
    b: k === 'name' || k === 'title',
    a: 'C',
    ...(options && { o: Object.fromEntries(options.map((o) => [o, true])) }),
    ...(k === 'review' && { u: null }),
    ...more,
  }
}

/** The standard bill, as every shop's prints until it saves its own. */
export const STANDARD_LINES: BillDesignLine[] = (
  ['name', 'legal', 'address', 'phone', 'gst', 'fssai', 'title', 'rule', 'info', 'items', 'rule', 'upi', 'rule', 'thanks'] as const
).map((k) => billLine(k))

/** Who prints the bill: the shop, its saved details, its UPI QR and its own layout. */
export function billShop(business: OwnerBusiness | null | undefined, billing: BillingSettings | null | undefined): ShopInfo {
  const name = business?.name ?? 'Bill'
  const gst = billing?.gstEnabled && billing.available
  return {
    name,
    address: business?.address,
    phone: business?.phone,
    upi: billing?.upiQrOnBill ? upiPayee(billing, name) : null,
    design: billing?.billDesign,
    details: {
      address: [business?.address, business?.city].filter(Boolean).join(', ') || null,
      phone: business?.phone ?? null,
      fssai: billing?.fssai ?? null,
      footer: billing?.billFooter ?? null,
      ...(gst && { gstin: billing.gstin, legalName: billing.legalName ?? undefined }),
    },
  }
}

export function useSaveBillDesign() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (design: BillDesign | null) => apiClient.put<BillingSettings>('business/bill-design', { design }),
    onSuccess: (saved) => qc.setQueryData(['pos-billing'], saved),
  })
}
