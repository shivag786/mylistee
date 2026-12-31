import { Banknote, CreditCard, NotebookPen, Smartphone, type LucideIcon } from 'lucide-react'

export type PayWay = 'cod' | 'upi' | 'card' | 'credit'

export interface PayWayLook {
  key: PayWay
  label: string
  icon: LucideIcon
  /** Its own colour everywhere: chosen (filled) and waiting (tinted). */
  on: string
  off: string
}

/** Cash green, UPI violet, card blue, khata orange: told apart without reading. */
export const PAY_WAYS: PayWayLook[] = [
  { key: 'cod', label: 'Cash', icon: Banknote, on: 'border-success bg-success text-white', off: 'border-success/30 bg-success-soft text-success' },
  { key: 'upi', label: 'UPI', icon: Smartphone, on: 'border-violet-600 bg-violet-600 text-white', off: 'border-violet-200 bg-violet-50 text-violet-700' },
  { key: 'card', label: 'Card', icon: CreditCard, on: 'border-sky-600 bg-sky-600 text-white', off: 'border-sky-200 bg-sky-50 text-sky-700' },
  { key: 'credit', label: 'Khata', icon: NotebookPen, on: 'border-orange-600 bg-orange-600 text-white', off: 'border-orange-200 bg-orange-50 text-orange-700' },
]

/** Khata needs a mobile number, so it is taken one bill at a time. */
export const QUICK_WAYS = PAY_WAYS.filter((w) => w.key !== 'credit')
