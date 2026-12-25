import { formatRupees } from './coinMoney'

/** A prize's price before and now; null (or absent, on an older API) when it is not on something priced. */
export interface PrizePrices {
  normalPrice?: number | null
  payPrice?: number | null
}

/** Rupees the winner keeps, or null when the prize has no price to compare. */
export function savedOn({ normalPrice, payPrice }: PrizePrices): number | null {
  return normalPrice == null || payPrice == null || payPrice >= normalPrice
    ? null
    : normalPrice - payPrice
}

/** "You save ₹66!" */
export function saveTitle(prize: PrizePrices, otherwise: string): string {
  const saved = savedOn(prize)
  return saved === null ? otherwise : `You save ${formatRupees(saved)}!`
}

/** A prize in words: its value ("10% off"), unless its title already says it ("10% off next bill"). */
export function prizeWords({ title, rewardValue }: { title: string; rewardValue?: string | null }): string {
  return rewardValue && !title.toLowerCase().includes(rewardValue.toLowerCase()) ? rewardValue : title
}
