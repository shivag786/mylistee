import { apiClient } from '@/services/apiClient'

export type PayoutStatus =
  'draft' | 'requested' | 'needs_clarification' | 'under_review' | 'activated' | 'suspended'

/** Where the shop's share of an online payment is (backend: Payment::payoutStage). */
export type PayoutStage =
  | 'coming'
  | 'bank_needed'
  | 'held'
  | 'sending'
  | 'on_way'
  | 'retrying'
  | 'in_bank'
  | 'refunded'

export interface Payout {
  stage: PayoutStage
  label: string
  /** Exactly what was sent to the shop; null when it did not go with Route. */
  amount: number | null
  expectedOn: string | null
  settledAt: string | null
  utr: string | null
}

const day = (d: string) =>
  new Date(d).toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })

/** "by 31 Dec" on the way, "29 Dec · UTR …" once in the bank. */
export function payoutDetail(p: Payout): string | null {
  if (p.stage === 'in_bank') {
    return (
      [p.settledAt && day(p.settledAt), p.utr && `UTR ${p.utr}`].filter(Boolean).join(' · ') || null
    )
  }
  return p.expectedOn ? `Usually by ${day(p.expectedOn)}` : null
}

export interface PayoutAccount {
  status: PayoutStatus
  active: boolean
  created: boolean
  legalName: string
  businessType: string
  subcategory: string
  contactName: string
  email: string
  phone: string
  street: string
  city: string
  state: string
  postalCode: string
  panLast4?: string | null
  bankLast4?: string | null
  ifsc?: string | null
  beneficiaryName?: string | null
  requirements: { field?: string; reason?: string; description?: string; url?: string }[]
  error?: string | null
  activatedAt?: string | null
  updatedAt?: string | null
}

export interface PayoutState {
  /** The bank form is open. */
  routeOn: boolean
  /** Payments already go straight to the shop. */
  direct: boolean
  keepPercent: number
  holdCakes: boolean
  account: PayoutAccount | null
  suggested: {
    legalName: string
    contactName: string
    email: string
    phone: string
    street: string
    city: string
    subcategory: string
  } | null
  paidOut: { total: number; inBank: number; onWay: number; onHold: number; waiting: number }
}

export interface PayoutForm {
  legalName?: string
  businessType?: string
  subcategory?: string
  contactName?: string
  email?: string
  phone?: string
  street?: string
  city?: string
  state?: string
  postalCode?: string
  pan?: string
  gst?: string
  accountNumber: string
  accountNumber_confirmation: string
  ifsc: string
  beneficiaryName: string
}

export interface CakePayFee {
  payer: 'shop' | 'customer'
  percent: number
}

/** What an online payment's fee went on. Admin only. */
export interface PaymentCosts {
  /** Razorpay's charge on the payment, GST included. */
  gateway: number
  /** Razorpay's charge for sending the shop its money, GST included. */
  settlement: number
  /** What is left for Listee. */
  listee: number
  /** Razorpay has not reported a charge yet; worked out from the rates. */
  estimated: boolean
}

export interface AdminPayouts {
  settings: {
    enabled: boolean
    keepPercent: number
    holdCakes: boolean
    /** Shops may add their bank account before direct payouts are on. */
    collecting: boolean
    /** Razorpay's rates before GST, used for costs until it reports the real ones. */
    gatewayRate: number
    transferRate: number
  }
  /** Listee Pay fee on cake payments: who bears it and the percent. */
  cakePay?: CakePayFee
  razorpayConfigured: boolean
  webhookEvents: string[]
  totals: {
    sent: number
    inBank: number
    onHold: number
    waiting: number
    activeShops: number
    /** The fee taken: Razorpay's two charges and Listee's part. */
    kept: number
    charges: number
    settlementCharges: number
    listee: number
  }
  accounts: (PayoutAccount & { business: { id: number; name?: string; slug?: string } })[]
  transfers: {
    id: string
    business?: string
    purpose: string
    amount: number
    shopShare: number | null
    costs: PaymentCosts | null
    payout: Payout
    status: string
    onHold: boolean
    error?: string | null
    paymentStatus?: string
    createdAt?: string
  }[]
}

export const PAYOUT_STATUS: Record<PayoutStatus, { label: string; tone: string; hint: string }> = {
  draft: {
    label: 'Not sent',
    tone: 'bg-gray-100 text-gray-700',
    hint: 'Fill in the form and send it.',
  },
  requested: { label: 'Sent', tone: 'bg-sky-100 text-sky-800', hint: 'Razorpay has your details.' },
  needs_clarification: {
    label: 'Needs info',
    tone: 'bg-amber-100 text-amber-900',
    hint: 'Razorpay could not verify this. Correct what is listed below and send it again.',
  },
  under_review: {
    label: 'Being checked',
    tone: 'bg-sky-100 text-sky-800',
    hint: 'Razorpay puts a small test amount in your account to check it. You will get an alert when it is done.',
  },
  activated: {
    label: 'Active',
    tone: 'bg-emerald-100 text-emerald-800',
    hint: 'Your bank account is verified.',
  },
  suspended: {
    label: 'Stopped',
    tone: 'bg-rose-100 text-rose-800',
    hint: 'Razorpay stopped this account. Please contact Listee.',
  },
}

export const BUSINESS_TYPES = [
  { value: 'proprietorship', label: 'Proprietorship (one owner)' },
  { value: 'individual', label: 'Individual (not registered)' },
  { value: 'partnership', label: 'Partnership' },
  { value: 'private_limited', label: 'Private limited' },
  { value: 'llp', label: 'LLP' },
  { value: 'public_limited', label: 'Public limited' },
  { value: 'not_yet_registered', label: 'Not yet registered' },
  { value: 'other', label: 'Other' },
]

export const SUBCATEGORIES = [
  { value: 'restaurant', label: 'Restaurant / café' },
  { value: 'bakeries', label: 'Bakery / cake shop' },
  { value: 'catering', label: 'Catering' },
  { value: 'food_court', label: 'Food court / stall' },
  { value: 'dairy_products', label: 'Dairy / sweets' },
  { value: 'online_food_ordering', label: 'Cloud kitchen' },
]

export const INDIAN_STATES = [
  'Andhra Pradesh',
  'Arunachal Pradesh',
  'Assam',
  'Bihar',
  'Chhattisgarh',
  'Goa',
  'Gujarat',
  'Haryana',
  'Himachal Pradesh',
  'Jharkhand',
  'Karnataka',
  'Kerala',
  'Madhya Pradesh',
  'Maharashtra',
  'Manipur',
  'Meghalaya',
  'Mizoram',
  'Nagaland',
  'Odisha',
  'Punjab',
  'Rajasthan',
  'Sikkim',
  'Tamil Nadu',
  'Telangana',
  'Tripura',
  'Uttar Pradesh',
  'Uttarakhand',
  'West Bengal',
  'Andaman and Nicobar Islands',
  'Chandigarh',
  'Dadra and Nagar Haveli and Daman and Diu',
  'Delhi',
  'Jammu and Kashmir',
  'Ladakh',
  'Lakshadweep',
  'Puducherry',
]

export const payoutService = {
  state: () => apiClient.get<PayoutState>('business/payout-account'),
  save: (form: PayoutForm) => apiClient.post<PayoutState>('business/payout-account', form),
  refresh: () => apiClient.post<PayoutState>('business/payout-account/refresh'),

  admin: () => apiClient.get<AdminPayouts>('admin/payouts'),
  adminSettings: (v: Partial<AdminPayouts['settings']> & { cakePay?: Partial<CakePayFee> }) =>
    apiClient.put<AdminPayouts>('admin/payouts/settings', v),
  adminRefresh: (businessId: number) =>
    apiClient.post<AdminPayouts>(`admin/payouts/accounts/${businessId}/refresh`),
  adminRetry: (id: string) => apiClient.post<AdminPayouts>(`admin/payouts/transfers/${id}/retry`),
  adminRelease: (id: string) =>
    apiClient.post<AdminPayouts>(`admin/payouts/transfers/${id}/release`),
}
