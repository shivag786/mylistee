/**
 * Spin wheel builder helpers: the reward kinds a shop picks from, the words
 * written for them, "how often" as three buttons, and ready wheels.
 */
import type { OfferType } from './types'

export type SpinKind = Extract<
  OfferType,
  'percentage' | 'flat' | 'free_item' | 'bogo' | 'cashback' | 'mystery'
>

export const SPIN_KINDS: { type: SpinKind; label: string; icon: string }[] = [
  { type: 'percentage', label: '% off', icon: '％' },
  { type: 'flat', label: '₹ off', icon: '₹' },
  { type: 'free_item', label: 'Free item', icon: '🎁' },
  { type: 'bogo', label: 'Buy 1 get 1', icon: '2️⃣' },
  { type: 'cashback', label: 'Cashback', icon: '💰' },
  { type: 'mystery', label: 'Surprise', icon: '❓' },
]

export type HowOften = 'rarely' | 'sometimes' | 'often'

/** Weight = how many "tickets" this reward gets in the draw. */
export const HOW_OFTEN: Record<HowOften, { label: string; weight: number; hint: string }> = {
  rarely: { label: 'Rarely', weight: 1, hint: 'A big prize. Comes now and then.' },
  sometimes: { label: 'Sometimes', weight: 3, hint: 'A normal prize.' },
  often: { label: 'Often', weight: 6, hint: 'A small prize most people get.' },
}

export function howOftenOf(weight: number): HowOften {
  if (weight <= 1) return 'rarely'
  if (weight <= 4) return 'sometimes'
  return 'often'
}

export interface SpinInput {
  amount?: string
  item?: string
  minBill?: string
}

/** The offer title and the big wheel text for a kind + value. */
export function spinText(
  kind: SpinKind,
  { amount = '', item = '', minBill = '' }: SpinInput,
): {
  title: string
  reward: string
} {
  const n = amount.trim()
  const thing = item.trim()
  const over = Number(minBill) > 0 ? ` on bills over ₹${Number(minBill)}` : ''
  switch (kind) {
    case 'percentage':
      return n
        ? { title: `${n}% off your bill${over}`, reward: `${n}% OFF` }
        : { title: '', reward: '' }
    case 'flat':
      return n
        ? { title: `₹${n} off your bill${over}`, reward: `₹${n} OFF` }
        : { title: '', reward: '' }
    case 'cashback':
      return n
        ? { title: `₹${n} cashback${over}`, reward: `₹${n} CASHBACK` }
        : { title: '', reward: '' }
    case 'free_item':
      return thing
        ? { title: `Free ${thing}${over}`, reward: `FREE ${thing}` }
        : { title: '', reward: '' }
    case 'bogo':
      return thing
        ? { title: `Buy 1 get 1 ${thing}`, reward: `BUY 1 GET 1` }
        : { title: '', reward: '' }
    case 'mystery':
      return { title: 'Surprise gift on your next visit', reward: 'SURPRISE!' }
  }
}

export type WheelId = 'cafe' | 'bakery' | 'restaurant'

interface Slice extends SpinInput {
  kind: SpinKind
  often: HowOften
}

export const READY_WHEELS: Record<WheelId, { label: string; slices: Slice[] }> = {
  cafe: {
    label: '☕ Cafe',
    slices: [
      { kind: 'percentage', amount: '5', often: 'often' },
      { kind: 'flat', amount: '20', often: 'often' },
      { kind: 'percentage', amount: '10', often: 'sometimes' },
      { kind: 'free_item', item: 'cookie', minBill: '150', often: 'sometimes' },
      { kind: 'bogo', item: 'coffee', often: 'rarely' },
      { kind: 'mystery', often: 'rarely' },
    ],
  },
  bakery: {
    label: '🎂 Bakery',
    slices: [
      { kind: 'percentage', amount: '5', often: 'often' },
      { kind: 'flat', amount: '30', minBill: '300', often: 'often' },
      { kind: 'free_item', item: 'pastry', minBill: '400', often: 'sometimes' },
      { kind: 'percentage', amount: '10', minBill: '500', often: 'sometimes' },
      { kind: 'flat', amount: '100', minBill: '1000', often: 'rarely' },
      { kind: 'mystery', often: 'rarely' },
    ],
  },
  restaurant: {
    label: '🍽️ Restaurant',
    slices: [
      { kind: 'percentage', amount: '5', often: 'often' },
      { kind: 'free_item', item: 'cold drink', minBill: '300', often: 'often' },
      { kind: 'flat', amount: '50', minBill: '500', often: 'sometimes' },
      { kind: 'free_item', item: 'dessert', minBill: '600', often: 'sometimes' },
      { kind: 'percentage', amount: '15', minBill: '1000', often: 'rarely' },
      { kind: 'mystery', often: 'rarely' },
    ],
  },
}

/** The ready wheel that fits the shop's category best. */
export function wheelFor(slug: string | null | undefined): WheelId {
  if (slug === 'bakery' || slug === 'sweet-shop') return 'bakery'
  if (slug === 'restaurant' || slug === 'hotel' || slug === 'food-zone') return 'restaurant'
  return 'cafe'
}
