/**
 * Countries a mobile number can be from. Kept in step with the server's list
 * (App\Support\Phone), which is the one that decides; this one only helps the
 * customer type a valid number before anything is sent.
 */
export interface Country {
  iso: string
  dial: string
  name: string
  flag: string
  min: number
  max: number
}

export const COUNTRIES: Country[] = [
  { iso: 'IN', dial: '91', name: 'India', flag: '🇮🇳', min: 10, max: 10 },
  { iso: 'AE', dial: '971', name: 'United Arab Emirates', flag: '🇦🇪', min: 9, max: 9 },
  { iso: 'SA', dial: '966', name: 'Saudi Arabia', flag: '🇸🇦', min: 9, max: 9 },
  { iso: 'QA', dial: '974', name: 'Qatar', flag: '🇶🇦', min: 8, max: 8 },
  { iso: 'OM', dial: '968', name: 'Oman', flag: '🇴🇲', min: 8, max: 8 },
  { iso: 'KW', dial: '965', name: 'Kuwait', flag: '🇰🇼', min: 8, max: 8 },
  { iso: 'BH', dial: '973', name: 'Bahrain', flag: '🇧🇭', min: 8, max: 8 },
  { iso: 'NP', dial: '977', name: 'Nepal', flag: '🇳🇵', min: 10, max: 10 },
  { iso: 'BD', dial: '880', name: 'Bangladesh', flag: '🇧🇩', min: 10, max: 10 },
  { iso: 'LK', dial: '94', name: 'Sri Lanka', flag: '🇱🇰', min: 9, max: 9 },
  { iso: 'SG', dial: '65', name: 'Singapore', flag: '🇸🇬', min: 8, max: 8 },
  { iso: 'MY', dial: '60', name: 'Malaysia', flag: '🇲🇾', min: 9, max: 10 },
  { iso: 'AU', dial: '61', name: 'Australia', flag: '🇦🇺', min: 9, max: 9 },
  { iso: 'GB', dial: '44', name: 'United Kingdom', flag: '🇬🇧', min: 10, max: 10 },
  { iso: 'US', dial: '1', name: 'USA / Canada', flag: '🇺🇸', min: 10, max: 10 },
]

export const DEFAULT_COUNTRY = 'IN'

export function countryOf(iso: string | null | undefined): Country {
  return COUNTRIES.find((c) => c.iso === iso) ?? COUNTRIES[0]
}

/** Digits only, without a typed country code or leading 0. */
export function cleanMobile(iso: string, input: string): string {
  const c = countryOf(iso)
  let digits = input.replace(/\D/g, '')
  if (digits.length > c.max && digits.startsWith(c.dial) && digits.length - c.dial.length >= c.min) {
    digits = digits.slice(c.dial.length)
  }
  return digits.replace(/^0+/, '').slice(0, c.max)
}

export function isValidMobile(iso: string, digits: string): boolean {
  const c = countryOf(iso)
  if (!/^\d+$/.test(digits) || digits.length < c.min || digits.length > c.max) return false
  return c.iso !== 'IN' || /^[6-9]/.test(digits)
}

/** "+91 98765 43210" */
export function formatMobile(iso: string, digits: string): string {
  const c = countryOf(iso)
  const half = Math.ceil(digits.length / 2)
  return `+${c.dial} ${digits.slice(0, half)} ${digits.slice(half)}`.trim()
}

/** A stored number ("9876543210" or "+971501234567") as country + digits. */
export function splitStoredPhone(stored: string | null | undefined): { country: string; mobile: string } {
  const value = (stored ?? '').trim()
  if (!value.startsWith('+')) return { country: DEFAULT_COUNTRY, mobile: value.replace(/\D/g, '').slice(-10) }
  const digits = value.slice(1)
  const match = [...COUNTRIES]
    .filter((c) => c.iso !== 'IN')
    .sort((a, b) => b.dial.length - a.dial.length)
    .find((c) => digits.startsWith(c.dial))
  if (!match) return { country: DEFAULT_COUNTRY, mobile: digits.slice(-10) }
  return { country: match.iso, mobile: digits.slice(match.dial.length) }
}
