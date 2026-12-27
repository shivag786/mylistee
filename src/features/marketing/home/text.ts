import type { Business } from '@/features/businesses/types'
import type { CouponTicket, HeroDish } from '@/features/home/homeService'
import { ordinal } from '@/features/rewards/format'
import { formatClockTime, formatCurrency } from '@/utils/format'

const day = (d: Date) => d.toLocaleDateString('en-IN', { day: 'numeric', month: 'long' })
const clock = (d: Date) => formatClockTime(`${d.getHours()}:${d.getMinutes()}`)

/** "9 PM today", "2 January". An end at midnight is that whole day, wherever the visitor is. */
export function whenText(iso: string): string {
  if (iso.slice(11, 16) === '23:59') {
    const [y, m, d] = iso.slice(0, 10).split('-').map(Number)
    const date = new Date(y, m - 1, d)
    return date.toDateString() === new Date().toDateString() ? 'tonight' : day(date)
  }
  const date = new Date(iso)
  return date.toDateString() === new Date().toDateString() ? `${clock(date)} today` : day(date)
}

/** "Open till 11 PM", "Opens 9 AM"; null when the shop has not set its hours. */
export function hoursText(b: Business): string | null {
  if (b.closedUntil) return `Closed till ${whenText(b.closedUntil)}`
  if (!b.openingTime || !b.closingTime) return null
  if (b.openingTime.slice(0, 5) === b.closingTime.slice(0, 5)) return 'Open 24 hours'
  return b.isOpen ? `Open till ${formatClockTime(b.closingTime)}` : `Opens ${formatClockTime(b.openingTime)}`
}

/** The address without the city, state and PIN code the page already tells. */
export function areaText(b: Business): string {
  const city = b.city?.trim() ?? ''
  const parts = (b.area ?? '').split(',').map((p) => p.trim()).filter(Boolean)
  const at = parts.findIndex((p) => p.toLowerCase().startsWith(city.toLowerCase()))
  return (city && at > 0 ? parts.slice(0, at) : parts).join(', ').replace(/[\s-]*\b\d{6}\b/, '') || city
}

/** "22% off", else what the shop calls the dish ("Today's special"). */
export function dishLabel(d: HeroDish): string | null {
  return d.strikePrice && d.strikePrice > d.price ? `${Math.round((1 - d.price / d.strikePrice) * 100)}% off` : d.label
}

export const offersText = (b: Business) => b.perk ?? (b.offerCount === 1 ? '1 offer' : b.offerCount > 1 ? `${b.offerCount} offers` : null)

/** What a ticket asks for, and the words at its foot. */
export function ticketText(t: CouponTicket): { rule: string; foot: string; link: string } {
  const bill = t.minBill ? `bill of ${formatCurrency(t.minBill)} or more` : null
  switch (t.kind) {
    case 'code':
      return { rule: bill ? `On a ${bill}` : 'On any bill', foot: `Code ${t.code}`, link: 'See the shop' }
    case 'bill':
      return { rule: bill ? `On a ${bill}` : 'On any bill', foot: 'No code needed', link: 'See the shop' }
    case 'loyalty':
      return { rule: `On your ${ordinal(t.atOrder ?? 1)} order${bill ? `, ${bill}` : ''}`, foot: 'Regulars’ reward', link: 'See the shop' }
    case 'spin':
      return {
        rule: 'One try a day, prize on the spot',
        foot: t.startsAt ? `From ${whenText(t.startsAt)}` : t.endsAt ? `Till ${whenText(t.endsAt)}` : 'Open now',
        link: t.startsAt ? 'See the shop' : 'Spin now',
      }
  }
}

export const shopCount = (n: number) => (n === 0 ? 'No shops yet' : n === 1 ? '1 shop' : `${n} shops`)

/** "919451659849" → "+91 94516 59849" */
export function prettyPhone(digits: string): string {
  const d = digits.length === 10 ? `91${digits}` : digits
  return d.length === 12 && d.startsWith('91') ? `+91 ${d.slice(2, 7)} ${d.slice(7)}` : `+${d}`
}
