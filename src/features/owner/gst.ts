import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { apiClient } from '@/services/apiClient'
import { ownerKeys } from '@/features/owner/hooks/useOwner'
import { saveBillingSettings, type BillingSettings } from '@/features/pos/upi'

/** 15 characters: state, PAN, entity, Z, check (as the server checks it). */
export const GSTIN_PATTERN = /^[0-9]{2}[A-Z]{5}[0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/
export const FSSAI_PATTERN = /^[0-9]{14}$/

/** Rates the server takes; most food shops use the first, so the rest wait behind "Other". */
export const COMMON_RATES = [5, 18]
export const OTHER_RATES = [0, 12, 28]

/** Two-digit state codes of a GSTIN. */
const STATES: Record<string, string> = {
  '01': 'Jammu & Kashmir', '02': 'Himachal Pradesh', '03': 'Punjab', '04': 'Chandigarh', '05': 'Uttarakhand',
  '06': 'Haryana', '07': 'Delhi', '08': 'Rajasthan', '09': 'Uttar Pradesh', '10': 'Bihar', '11': 'Sikkim',
  '12': 'Arunachal Pradesh', '13': 'Nagaland', '14': 'Manipur', '15': 'Mizoram', '16': 'Tripura', '17': 'Meghalaya',
  '18': 'Assam', '19': 'West Bengal', '20': 'Jharkhand', '21': 'Odisha', '22': 'Chhattisgarh', '23': 'Madhya Pradesh',
  '24': 'Gujarat', '26': 'Dadra & Nagar Haveli and Daman & Diu', '27': 'Maharashtra', '29': 'Karnataka', '30': 'Goa',
  '31': 'Lakshadweep', '32': 'Kerala', '33': 'Tamil Nadu', '34': 'Puducherry', '35': 'Andaman & Nicobar Islands',
  '36': 'Telangana', '37': 'Andhra Pradesh', '38': 'Ladakh',
}

/** "Uttar Pradesh (09)" for a complete GSTIN of a known state, else null. */
export function gstinState(gstin: string): string | null {
  const code = gstin.slice(0, 2)
  return GSTIN_PATTERN.test(gstin) && STATES[code] ? `${STATES[code]} (${code})` : null
}

const paise = (n: number) => Math.round(n * 100) / 100

/** GST on `amount` at `rate`: inside the price, or added to it. Half is CGST, half SGST. */
export function gstOn(amount: number, rate: number, inclusive: boolean) {
  const before = inclusive ? paise((amount * 100) / (100 + rate)) : amount
  const total = inclusive ? amount : paise(amount + (amount * rate) / 100)
  const half = paise((total - before) / 2)
  return { before, cgst: half, sgst: paise(total - before - half), total }
}

export interface GstMonth {
  from: string
  to: string
  taxable: number
  cgst: number
  sgst: number
  bills: number
}

/** GST on this month's paid bills; only for a shop that charges it. */
export function useGstMonth(enabled: boolean) {
  return useQuery({
    queryKey: ['owner', 'gst-month'],
    queryFn: () => apiClient.get<GstMonth>('business/billing/gst-month'),
    enabled,
  })
}

export function useSaveGst() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: (values: Partial<BillingSettings>) => saveBillingSettings(values),
    onSuccess: (saved) => {
      qc.setQueryData(['pos-billing'], saved)
      // The setup card and the shop's own GST number come from these.
      return Promise.all([
        qc.invalidateQueries({ queryKey: ownerKeys.dashboard }),
        qc.invalidateQueries({ queryKey: ownerKeys.business }),
        qc.invalidateQueries({ queryKey: ['owner', 'gst-month'] }),
      ])
    },
  })
}
