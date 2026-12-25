import { formatClockTime } from '@/utils/format'
import type { PublicBusiness } from './publicTypes'

/** Open or closed right now, in words; null when the shop gave no timings. */
export function shopStatus(business: PublicBusiness): { open: boolean; label: string; detail: string } | null {
  if (business.closedUntil) {
    const till = new Date(business.closedUntil).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })
    return { open: false, label: 'Closed', detail: `till ${till}` }
  }
  const { openingTime, closingTime } = business
  if (!openingTime || !closingTime) return null
  if (openingTime === closingTime) return { open: business.isOpen, label: '24 ghante khula', detail: '' }
  return business.isOpen
    ? { open: true, label: 'Open', detail: `till ${formatClockTime(closingTime)}` }
    : { open: false, label: 'Closed', detail: `opens at ${formatClockTime(openingTime)}` }
}
