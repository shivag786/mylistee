import { formatClockTime } from '@/utils/format'
import type { PublicBusiness } from './publicTypes'

/** Open or closed right now, in words; null when the shop gave no timings. */
export function shopStatus(business: PublicBusiness): { open: boolean; label: string; detail: string } | null {
  if (business.closedUntil) {
    const till = new Date(business.closedUntil).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    return { open: false, label: 'Band hai', detail: `${till} tak` }
  }
  const { openingTime, closingTime } = business
  if (!openingTime || !closingTime) return null
  if (openingTime === closingTime) return { open: business.isOpen, label: '24 ghante khula', detail: '' }
  return business.isOpen
    ? { open: true, label: 'Khula hai', detail: `${formatClockTime(closingTime)} tak` }
    : { open: false, label: 'Band hai', detail: `${formatClockTime(openingTime)} par khulega` }
}
