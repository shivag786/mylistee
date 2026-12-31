/**
 * Spin prizes made from the shop's own menu: ₹ or % off a dish or a combo, or
 * something small free with it. Every idea says what the shop gives away.
 */
import { COMBO_DISHES, type Combo } from './comboTypes'
import type { Product } from './productTypes'
import { HOW_OFTEN, howOftenOf, type HowOften } from './spinBuilder'
import { splitSizedId } from './sizes'
import type { OfferType } from './types'
import { priceAt } from '@/features/games/prizeDraft'
import { rupees } from './components/grow/growTime'

/** A dish or combo the customer buys to use the prize. */
export interface SpinTarget {
  key: string
  kind: 'combo' | 'product'
  id: string
  name: string
  price: number
  imageUrl: string | null
  /** Dishes already inside it, whatever their size: never offered free with it. */
  contains: string[]
}

export type SpinWin = 'off' | 'percent' | 'free'

/** What the owner has picked in "Make your own". */
export interface SpinDraft {
  target: string
  win: SpinWin
  /** ₹ or %, as typed. */
  amount: string
  gift: string
  often: HowOften
}

/** What goes on the wheel, and what one win costs the shop. */
export interface NewPrize {
  gift: Product | null
  title: string
  type: OfferType
  /** The big words on the wheel. */
  rewardValue: string
  weight: number
  /** Menu price of what the shop gives, and what the customer still pays. */
  give: number
  pays: number
  /** `give` out of the full value, in %. */
  share: number
}

export interface SpinPrize extends NewPrize {
  draft: SpinDraft
  target: SpinTarget
}

/** Above this share of the full value the shop earns little. */
export const LOW_PROFIT_SHARE = 25
/** ₹ off that an idea starts from: about this share of the price, in round fives. */
const OFF_SHARE = { combo: 0.08, product: 0.12 } as const
const ROUND_TO = 5
const MIN_OFF = 10
const MAX_FAIR_PERCENT = 20
/** Prizes up to this many ₹ can come often; up to the second, sometimes. */
const OFTEN_UPTO = 20
const SOMETIMES_UPTO = 60
/** Ideas of each sort, so the list stays mixed; and all together, so it stays short. */
const PER_SORT = 4
export const MAX_IDEAS = 5

export const dishPrice = (p: Product) => p.effectivePrice ?? p.sellingPrice

/** On the menu, in stock and with a price. */
export const sellable = (p: Product) => p.isVisible && p.inStock && dishPrice(p) > 0

export function oftenFor(give: number): HowOften {
  if (give <= OFTEN_UPTO) return 'often'
  return give <= SOMETIMES_UPTO ? 'sometimes' : 'rarely'
}

/**
 * What a prize can be on: combos first, then dishes, best sellers on top. A
 * combo that will stop by itself is left out: the prize would outlive it.
 */
export function spinTargets(products: Product[], combos: Combo[]): SpinTarget[] {
  const dishes = products
    .filter(sellable)
    .sort((a, b) => Number(b.isBestseller) - Number(a.isBestseller) || dishPrice(b) - dishPrice(a))
  const live = combos.filter(
    (c) =>
      c.isActiveNow &&
      c.comboPrice > 0 &&
      !(c.autoDisable && c.endsAt),
  )
  return [
    ...live.map<SpinTarget>((c) => ({
      key: `combo:${c.id}`,
      kind: 'combo',
      id: c.id,
      name: c.name,
      price: c.comboPrice,
      imageUrl: c.imageUrl ?? c.items.find((i) => i.imageUrl)?.imageUrl ?? null,
      contains: c.items.map((i) => i.productId),
    })),
    ...dishes.map<SpinTarget>((p) => ({
      key: `product:${p.id}`,
      kind: 'product',
      id: p.id,
      name: p.name,
      price: dishPrice(p),
      imageUrl: p.imageUrl,
      contains: [splitSizedId(p.id).productId],
    })),
  ]
}

/** What can be given free with it, cheapest first. */
export function giftsFor<P extends Product>(
  target: Pick<SpinTarget, 'contains' | 'price'>,
  products: P[],
): P[] {
  return products
    .filter((p) => sellable(p) && !target.contains.includes(splitSizedId(p.id).productId) && dishPrice(p) < target.price)
    .sort((a, b) => dishPrice(a) - dishPrice(b))
}

/** A fair ₹ off to start from. */
export function fairOff(target: SpinTarget): number {
  return Math.max(
    MIN_OFF,
    Math.round((target.price * OFF_SHARE[target.kind]) / ROUND_TO) * ROUND_TO,
  )
}

/** A fair % off to start from, in round fives. */
export const fairPercent = (target: SpinTarget) =>
  Math.min(
    MAX_FAIR_PERCENT,
    Math.max(ROUND_TO, Math.round(((fairOff(target) / target.price) * 100) / ROUND_TO) * ROUND_TO),
  )

/** What `percent` off a price saves; what is left to pay is in whole rupees, and at least ₹1 less. */
export const percentOf = (price: number, percent: number) =>
  Math.round((price - priceAt(price, percent)) * 100) / 100

/** The prize for a draft, or null while something is missing or makes no sense. */
export function spinPrize(
  draft: SpinDraft,
  targets: SpinTarget[],
  products: Product[],
): SpinPrize | null {
  const target = targets.find((t) => t.key === draft.target)
  if (!target) return null
  const often = { draft, target, weight: HOW_OFTEN[draft.often].weight }

  if (draft.win !== 'free') {
    const percent = draft.win === 'percent'
    const amount = Number(draft.amount)
    if (!Number.isInteger(amount) || amount <= 0 || amount >= (percent ? 100 : target.price))
      return null
    const give = percent ? percentOf(target.price, amount) : amount
    const off = percent ? `${amount}%` : rupees(amount)
    return {
      ...often,
      gift: null,
      title: `${off} off ${target.name}`,
      type: percent ? 'percentage' : 'flat',
      rewardValue: `${off} OFF ${target.name}`,
      give,
      pays: Math.round((target.price - give) * 100) / 100,
      share: Math.round((give / target.price) * 100),
    }
  }

  const gift = giftsFor(target, products).find((p) => p.id === draft.gift)
  if (!gift) return null
  const give = dishPrice(gift)
  return {
    ...often,
    gift,
    title: `Free ${gift.name} with ${target.name}`,
    type: 'free_item',
    rewardValue: `FREE ${gift.name}`,
    give,
    pays: target.price,
    share: Math.round((give / (give + target.price)) * 100),
  }
}

/** The price a combo made for the wheel starts from: a fair bit under its dishes. */
export function comboStartPrice(total: number): number {
  const off = Math.max(MIN_OFF, Math.round((total * OFF_SHARE.combo) / ROUND_TO) * ROUND_TO)
  return Math.max(1, Math.floor(total - off))
}

const comboWords = (dishes: { name: string; quantity: number }[]) =>
  dishes.map((d) => (d.quantity > 1 ? `${d.quantity}× ${d.name}` : d.name)).join(' + ')

/** A combo made only for the winner, or null while a dish or a lower price is missing. */
export function comboPrize(
  dishes: { name: string; price: number; quantity: number }[],
  price: number,
  often: HowOften,
): NewPrize | null {
  if (dishes.length < COMBO_DISHES.min || dishes.length > COMBO_DISHES.max) return null
  const total = Math.round(dishes.reduce((sum, d) => sum + d.price * d.quantity, 0) * 100) / 100
  if (!Number.isInteger(price) || price <= 0 || price >= total) return null
  const give = Math.round((total - price) * 100) / 100
  return {
    gift: null,
    title: `${comboWords(dishes)} for ${rupees(price)}`,
    type: 'combo',
    rewardValue: `${rupees(price)} COMBO`,
    weight: HOW_OFTEN[often].weight,
    give,
    pays: price,
    share: Math.round((give / total) * 100),
  }
}

/** Something free with a combo made only for the wheel: the winner pays for the dishes. */
export function comboGiftPrize(
  dishes: { name: string; price: number; quantity: number }[],
  gift: Product | null | undefined,
  often: HowOften,
): NewPrize | null {
  if (!gift || dishes.length < COMBO_DISHES.min || dishes.length > COMBO_DISHES.max) return null
  const total = Math.round(dishes.reduce((sum, d) => sum + d.price * d.quantity, 0) * 100) / 100
  const give = dishPrice(gift)
  return {
    gift,
    title: `Free ${gift.name} with ${comboWords(dishes)}`,
    type: 'free_item',
    rewardValue: `FREE ${gift.name}`,
    weight: HOW_OFTEN[often].weight,
    give,
    pays: total,
    share: Math.round((give / (give + total)) * 100),
  }
}

/** A saved prize taken apart again, to change it on the same screen it was made on. */
export interface PrizeParts {
  draft: SpinDraft | null
  dishes: { productId: string; quantity: number }[]
  /** The combo's price, as typed. */
  price: string
  /** What came free with the combo instead of a lower price. */
  gift?: string
  often: HowOften
}

/**
 * Reads a prize back from its words. Null when it was not made from the menu
 * ("10% off next bill"), or what it is on has left the menu since.
 */
export function prizeParts(
  prize: { title: string; weight: number },
  targets: SpinTarget[],
  products: Product[],
): PrizeParts | null {
  const often = howOftenOf(prize.weight)
  const same = (a: string, b: string) => a.toLowerCase() === b.toLowerCase()
  const single = (draft: SpinDraft): PrizeParts => ({ draft, dishes: [], price: '', often })

  const off = /^(?:₹([\d,]+)|(\d{1,2})%) off (.+)$/i.exec(prize.title)
  const offOn = off && targets.find((t) => same(t.name, off[3]))
  if (off && offOn)
    return single({
      target: offOn.key,
      win: off[2] ? 'percent' : 'off',
      amount: off[2] ?? off[1].replaceAll(',', ''),
      gift: '',
      often,
    })

  for (const target of targets) {
    const gift = giftsFor(target, products).find((g) =>
      same(prize.title, `Free ${g.name} with ${target.name}`),
    )
    if (gift) return single({ target: target.key, win: 'free', amount: '', gift: gift.id, often })
  }

  const combo = /^(.+) for ₹([\d,]+)$/i.exec(prize.title)
  const gifted = combo ? null : /^Free (.+) with (.+ \+ .+)$/i.exec(prize.title)
  const gift = gifted && products.find((p) => sellable(p) && same(p.name, gifted[1]))
  const words = combo?.[1] ?? (gift ? gifted[2] : null)
  if (!words) return null
  const dishes = words.split(' + ').map((part) => {
    const [, count, name] = /^(?:(\d)× )?(.+)$/.exec(part) ?? []
    const dish = products.find((p) => sellable(p) && same(p.name, name ?? ''))
    return dish ? { productId: dish.id, quantity: Number(count ?? 1) } : null
  })
  if (dishes.length < COMBO_DISHES.min || dishes.some((d) => d === null)) return null
  return {
    draft: null,
    dishes: dishes.filter((d) => d !== null),
    price: combo?.[2].replaceAll(',', '') ?? '',
    ...(gift && { gift: gift.id }),
    often,
  }
}

/**
 * Ready prizes from the menu, mixed: ₹ off a combo, something free with a
 * combo, the same for dishes. Low-profit ones and those already on the wheel
 * are left out.
 */
export function spinIdeas(
  targets: SpinTarget[],
  products: Product[],
  onWheel: string[],
): SpinPrize[] {
  const have = onWheel.map((t) => t.toLowerCase())
  // Any ₹ or % off (or anything free) with it counts: one of each is enough.
  const running = (target: SpinTarget, win: SpinWin) =>
    have.some((t) => t.endsWith(` ${win === 'free' ? 'with' : 'off'} ${target.name.toLowerCase()}`))
  const usedGifts = new Set<string>()

  const make = (target: SpinTarget, win: SpinWin): SpinPrize | null => {
    if (running(target, win)) return null
    const gifts = win === 'free' ? giftsFor(target, products) : []
    // A new gift each time, so the ideas are not all "Free cold drink".
    const gift = gifts.find((g) => !usedGifts.has(g.id)) ?? gifts[0]
    const amount = fairOff(target)
    const prize = spinPrize(
      {
        target: target.key,
        win,
        amount: String(amount),
        gift: gift?.id ?? '',
        often: oftenFor(gift ? dishPrice(gift) : amount),
      },
      targets,
      products,
    )
    if (!prize || prize.share > LOW_PROFIT_SHARE) return null
    if (prize.gift) usedGifts.add(prize.gift.id)
    return prize
  }

  const sort = (kind: SpinTarget['kind'], win: SpinWin) => {
    const out: SpinPrize[] = []
    for (const t of targets) {
      if (out.length === PER_SORT) break
      const prize = t.kind === kind ? make(t, win) : null
      if (prize) out.push(prize)
    }
    return out
  }

  const sorts = [
    sort('combo', 'free'),
    sort('combo', 'off'),
    sort('product', 'free'),
    sort('product', 'off'),
  ]
  return Array.from({ length: PER_SORT }, (_, i) => sorts.map((s) => s[i]))
    .flat()
    .filter(Boolean)
    .slice(0, MAX_IDEAS)
}
