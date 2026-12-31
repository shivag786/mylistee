import { NO_LIMITS } from '@/features/owner/prizeTime'
import { splitSizedId } from '@/features/owner/sizes'
import type { GameDish, GameRun, PrizeDraft } from './types'

/** What the dishes of a prize cost today; null when one has left the menu. */
export function normalPrice(draft: Pick<PrizeDraft, 'items'>, menu: GameDish[]): number | null {
  let sum = 0
  for (const item of draft.items) {
    const dish = menu.find((d) => d.productId === item.productId)
    if (!dish) return null
    sum += dish.price * item.quantity
  }
  return Math.round(sum * 100) / 100
}

export function prizeName(draft: Pick<PrizeDraft, 'items'>, menu: GameDish[]): string {
  return draft.items
    .map(
      (i) =>
        `${i.quantity > 1 ? `${i.quantity}× ` : ''}${menu.find((d) => d.productId === i.productId)?.name ?? '?'}`,
    )
    .join(' + ')
}

/** The same dishes, for the same layers, at the same hours: once is enough. */
export const prizeKey = (p: PrizeDraft, menu: GameDish[]) =>
  [p.at, prizeName(p, menu), p.from, p.to].join('|')

/** The price after `percent` off, in whole rupees, and at least ₹1 less. */
export function priceAt(normal: number, percent: number): number {
  return Math.max(1, Math.min(Math.round(normal * (1 - percent / 100)), Math.ceil(normal) - 1))
}

/** Why a prize can't be used, or null. The price may only go down. */
export function prizeProblem(
  draft: PrizeDraft,
  menu: GameDish[],
  comboItems: { min: number; max: number },
): string | null {
  const normal = normalPrice(draft, menu)
  if (normal === null) return 'One of the dishes is not on your menu now.'
  if (draft.kind === 'combo' && draft.items.length < comboItems.min)
    return `Choose at least ${comboItems.min} dishes.`
  if (draft.items.length === 0) return 'Choose a dish.'
  if (!(draft.price >= 1)) return 'Set the prize price.'
  if (draft.price >= normal) return `It must be less than ₹${normal}.`
  return null
}

/** How much less a suggested big prize costs, in percent. */
const IDEA_PERCENT = 20
/** How much less the suggested small prize costs, in percent. */
export const SAFE_PERCENT = 10

/** A small prize to suggest for `at` layers: the cheapest dish of the big ones, for a little less. */
export function safeIdea(prizes: PrizeDraft[], menu: GameDish[], at: number): PrizeDraft | null {
  const ids = new Set(prizes.flatMap((p) => p.items.map((i) => i.productId)))
  const dish = menu.filter((d) => ids.has(d.productId)).sort((a, b) => a.price - b.price)[0]
  return dish
    ? {
        ...NO_LIMITS,
        at,
        kind: 'product',
        items: [{ productId: dish.productId, quantity: 1 }],
        price: priceAt(dish.price, SAFE_PERCENT),
      }
    : null
}

/** Enough to choose from without a long list. */
export const MAX_IDEAS = 5

/**
 * Ready big prizes from the menu, mixed: a dish for less, and the cheapest
 * item free with a dish. Those already there are left out.
 */
export function bigIdeas(menu: GameDish[], have: PrizeDraft[]): PrizeDraft[] {
  const there = new Set(have.map((p) => prizeName(p, menu)))
  const small = [...menu].sort((a, b) => a.price - b.price)
  // The middle of the menu: worth winning, and not the shop's dearest dish.
  const main = small.slice(Math.floor(small.length / 3)).filter((d) => d.price > small[0].price)
  const one = (d: GameDish) => ({ productId: d.productId, quantity: 1 })
  return main
    .flatMap((d, i): PrizeDraft[] => {
      const gift = small.find(
        (g) => g.price < d.price && splitSizedId(g.productId).productId !== splitSizedId(d.productId).productId,
      )
      const base = { ...NO_LIMITS, at: null }
      return i % 2 === 1 && gift
        ? [{ ...base, kind: 'combo', items: [one(d), one(gift)], price: d.price }]
        : [{ ...base, kind: 'product', items: [one(d)], price: priceAt(d.price, IDEA_PERCENT) }]
    })
    .filter((p) => !there.has(prizeName(p, menu)))
    .slice(0, MAX_IDEAS)
}

/** Small prizes for the layers on the way: from the big ones, else the cheapest dishes. */
export function smallIdeas(menu: GameDish[], big: PrizeDraft[], at: number): PrizeDraft[] {
  const idea = safeIdea(big, menu, at)
  if (idea) return [idea]
  return [...menu]
    .sort((a, b) => a.price - b.price)
    .flatMap((d) => safeIdea([{ ...NO_LIMITS, at, kind: 'product', items: [{ productId: d.productId, quantity: 1 }], price: 0 }], menu, at) ?? [])
    .filter((p) => p.price < (normalPrice(p, menu) ?? 0))
    .slice(0, MAX_IDEAS)
}

/** The last run's prizes, ready to start again; the ones that no longer fit the menu are left out. */
export function draftsFrom(
  run: Pick<GameRun, 'prizes'> | null,
  menu: GameDish[],
  comboItems: { min: number; max: number },
): PrizeDraft[] {
  return (run?.prizes ?? [])
    .map(({ kind, items, price, at, from, to, perDay }) => ({
      kind,
      items,
      price,
      at,
      from,
      to,
      perDay,
    }))
    .filter((d) => prizeProblem(d, menu, comboItems) === null)
}
