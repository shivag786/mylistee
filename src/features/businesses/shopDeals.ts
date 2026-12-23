import type { ShopPerks } from '@/features/rewards/types'
import type { PublicMenuSection, PublicProduct } from './publicTypes'

export interface ShopDeal {
  key: string
  /** Dishes on offer, money off the bill, a code, or a reward for the next visit. */
  kind: 'items' | 'bill' | 'coupon' | 'next'
  tag: string
  title: string
  note: string
  /** When it switches itself off (ISO). */
  endsAt?: string | null
  /** The code behind a coupon. */
  code?: string
  /** The dishes an 'items' offer is on. */
  products?: PublicProduct[]
}

/** Everything that makes ordering here cheaper today: running offers first, then the bill, codes and the next visit. */
export function shopDeals(menu: PublicMenuSection[], perks?: ShopPerks): ShopDeal[] {
  const promos = new Map<string, { deal: ShopDeal; items: PublicProduct[] }>()
  for (const product of menu.flatMap((s) => s.products)) {
    if (!product.promo || !product.inStock) continue
    const { name, label, typeLabel, window, endsAt } = product.promo
    const key = `${name}|${label}|${endsAt ?? ''}`
    const promo = promos.get(key) ?? { deal: { key, kind: 'items' as const, tag: window || typeLabel, title: label, note: '', endsAt }, items: [] }
    promo.items.push(product)
    promos.set(key, promo)
  }

  const deals: ShopDeal[] = [...promos.values()].map(({ deal, items }) => ({
    ...deal,
    products: items,
    note: items.length === 1 ? items[0].name : `${items[0].name} aur ${items.length - 1} item par`,
  }))
  if (perks?.billDiscount) {
    const { minBill, label } = perks.billDiscount
    deals.push({ key: 'bill', kind: 'bill', tag: 'Poore bill par', title: label, note: minBill > 0 ? `₹${minBill}+ ke bill par, apne aap` : 'Har bill par, apne aap' })
  }
  for (const c of perks?.coupons ?? []) {
    deals.push({ key: c.code, kind: 'coupon', tag: c.personal ? 'Aapka coupon' : 'Coupon', title: c.label, note: c.minBill ? `₹${c.minBill}+ ke bill par` : 'Kisi bhi bill par', code: c.code })
  }
  if (perks?.comeback) {
    const { label, days, minBill } = perks.comeback
    deals.push({ key: 'comeback', kind: 'next', tag: 'Agli baar', title: label, note: `Aaj order karo, ${days} din mein use karo${minBill ? ` (₹${minBill}+)` : ''}` })
  }
  return deals
}

/** The one end time every deal shares, for a single clock on top; else null. */
export function sharedEnd(deals: ShopDeal[]): string | null {
  const end = deals[0]?.endsAt ?? null
  return end && deals.every((d) => d.endsAt === end) ? end : null
}
