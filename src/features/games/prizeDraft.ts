import { NO_LIMITS } from '@/features/owner/prizeTime'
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
