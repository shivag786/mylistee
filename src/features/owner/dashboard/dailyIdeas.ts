import { ROUTES } from '@/constants/routes'
import type { OwnerModuleId } from '@/features/owner/ownerNav'
import type { DailyIdea, DailyIdeaKey } from '@/features/owner/types'

export interface IdeaCopy {
  title: string
  text: string
  /** What the shop loses by leaving this undone. */
  risk: string
  cta: string
  to: string
  module: OwnerModuleId
  /** Panel colour behind the drawing. */
  tint: string
}

export const IDEA_COPY: Record<DailyIdeaKey, IdeaCopy> = {
  qr: {
    title: 'Put your QR on every table',
    text: 'Customers scan it, see your menu and order from their own phone.',
    risk: 'A customer who waits too long for the menu can get up and go to another shop.',
    cta: 'Get my QR',
    to: ROUTES.owner.qr,
    module: 'qr',
    tint: 'bg-danger-soft',
  },
  bill: {
    title: 'Add a mobile number to every bill',
    text: 'You can call that customer back later, and AI learns what sells in your shop.',
    risk: 'Without the number, a customer who leaves is lost. You have no way to call them back.',
    cta: 'Make a bill',
    to: ROUTES.owner.quickOrder,
    module: 'orders',
    tint: 'bg-info-soft',
  },
  combo: {
    title: 'Start a combo',
    text: 'Two items at one price make each bill bigger. AI sets the price for you.',
    risk: 'If another shop gives a better deal, your customer can go there.',
    cta: 'See combo ideas',
    to: ROUTES.owner.growSales,
    module: 'grow_sales',
    tint: 'bg-warning-soft',
  },
  spin: {
    title: 'Let customers spin and win',
    text: 'They win a small prize and come back to use it.',
    risk: 'With no reason to come back, a customer can forget your shop.',
    cta: 'Set up the wheel',
    to: `${ROUTES.owner.growSales}?tab=spin`,
    module: 'grow_sales',
    tint: 'bg-gold-soft',
  },
  whatsapp: {
    title: 'Send a next-visit offer on WhatsApp',
    text: 'The offer goes to the customer after the bill, so they have a reason to return.',
    risk: 'If you don’t remind your customers, another shop will.',
    cta: 'Set up WhatsApp',
    to: `${ROUTES.owner.growSales}?tab=whatsapp`,
    module: 'grow_sales',
    tint: 'bg-success-soft',
  },
}

const count = (n: number, one: string, many: string) =>
  `${n.toLocaleString('en-IN')} ${n === 1 ? one : many}`

/** The shop's own loss in one line, from real counts only. `big` is the number to show large. */
export function lossLine(d: DailyIdea): { big: string | null; text: string } {
  const lost = d.visits - d.customerOrders
  if (d.visits > 0 && !d.orderingOpen) {
    return {
      big: d.visits.toLocaleString('en-IN'),
      text: `${d.visits === 1 ? 'visit' : 'visits'} to your shop page in ${d.windowDays} days, but online ordering is off, so customers can’t order there.`,
    }
  }
  if (lost > 0) {
    return {
      big: lost.toLocaleString('en-IN'),
      text: `${lost === 1 ? 'visit' : 'visits'} to your shop page in ${d.windowDays} days ended without an order. You may be losing these customers.`,
    }
  }
  if (d.lapsedCustomers > 0) {
    return {
      big: d.lapsedCustomers.toLocaleString('en-IN'),
      text: `old ${d.lapsedCustomers === 1 ? 'customer has' : 'customers have'} not come back in over a month. You may be losing them.`,
    }
  }
  if (d.visits === 0) {
    return {
      big: null,
      text: `Nobody opened your shop page in the last ${d.windowDays} days. Customers who can’t find you go to another shop.`,
    }
  }
  return {
    big: null,
    text: `${count(d.customerOrders, 'order', 'orders')} from customers in ${d.windowDays} days. Keep them coming back, or another shop will get them.`,
  }
}
