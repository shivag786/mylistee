import { apiClient } from '@/services/apiClient'

export type PayoutStatus =
  'draft' | 'requested' | 'needs_clarification' | 'under_review' | 'activated' | 'suspended'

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
  routeOn: boolean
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
  paidOut: { total: number; onHold: number; waiting: number }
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
  gstPercent: number
}

export interface AdminPayouts {
  settings: { enabled: boolean; keepPercent: number; holdCakes: boolean }
  /** Listee Pay fee on cake payments: who bears it, the percent and GST on it. */
  cakePay?: CakePayFee
  razorpayConfigured: boolean
  webhookEvents: string[]
  totals: { sent: number; onHold: number; waiting: number; activeShops: number }
  accounts: (PayoutAccount & { business: { id: number; name?: string; slug?: string } })[]
  transfers: {
    id: string
    business?: string
    purpose: string
    amount: number
    shopShare: number | null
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
    hint: 'Razorpay needs something more — see below.',
  },
  under_review: {
    label: 'Being checked',
    tone: 'bg-sky-100 text-sky-800',
    hint: 'Razorpay is checking it, usually within a day or two.',
  },
  activated: {
    label: 'Active',
    tone: 'bg-emerald-100 text-emerald-800',
    hint: 'Online payments go straight to your bank.',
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
