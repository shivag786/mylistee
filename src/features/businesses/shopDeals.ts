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
    note: items.length === 1 ? items[0].name : `On ${items[0].name} and ${items.length - 1} more`,
  }))
  if (perks?.billDiscount) {
    const { minBill, label } = perks.billDiscount
    deals.push({ key: 'bill', kind: 'bill', tag: 'On the full bill', title: label, note: minBill > 0 ? `On bills of ₹${minBill}+, added by itself` : 'On every bill, added by itself' })
  }
  for (const c of perks?.coupons ?? []) {
    deals.push({ key: c.code, kind: 'coupon', tag: c.personal ? 'Your coupon' : 'Coupon', title: c.label, note: c.minBill ? `On bills of ₹${c.minBill}+` : 'On any bill', code: c.code })
  }
  if (perks?.comeback) {
    const { label, days, minBill } = perks.comeback
    deals.push({ key: 'comeback', kind: 'next', tag: 'Next visit', title: label, note: `Order today, use it within ${days} days${minBill ? ` (₹${minBill}+)` : ''}` })
  }
  return deals
}

/** The one end time every deal shares, for a single clock on top; else null. */
export function sharedEnd(deals: ShopDeal[]): string | null {
  const end = deals[0]?.endsAt ?? null
  return end && deals.every((d) => d.endsAt === end) ? end : null
}
