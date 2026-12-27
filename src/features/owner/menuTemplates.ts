import { ROUTES } from '@/constants/routes'
import type { OwnerMenuLayoutGroup, OwnerMenuState } from '@/features/owner/ownerMenuLayout'

/**
 * The short menu, one for each kind of shop: ten pages everyone needs, plus
 * what that kind of shop uses every day. Everything else waits under "More
 * tools". The admin starts a category menu from one of these (Menu position)
 * and may change it; vendors do not choose.
 */
const R = ROUTES.owner

export const MENU_TEMPLATES = [
  { id: 'every', label: 'Every shop', extras: [] },
  { id: 'restaurant', label: 'Restaurant / hotel', extras: [R.bookings, R.khata] },
  { id: 'cafe', label: 'Cafe', extras: [R.bookings] },
  { id: 'bakery', label: 'Bakery', extras: [R.cakes] },
  { id: 'counter', label: 'Fast food / tea / sweets / grocery', extras: [R.khata] },
] as const satisfies readonly { id: string; label: string; extras: string[] }[]

export type MenuTemplateId = (typeof MENU_TEMPLATES)[number]['id']

/** Used by some shops only: up with the daily pages for them, under More tools for the rest. */
const SOME_SHOPS: string[] = [R.bookings, R.khata, R.cakes]
/** An order for a cake must not be missed: it stands right after Home. */
const FIRST: string[] = [R.cakes]

const items = (pages: string[], state: OwnerMenuState) => pages.map((to) => ({ to, state }))

/** A template as a menu layout, with every page placed. */
export function menuTemplate(id: MenuTemplateId): OwnerMenuLayoutGroup[] {
  const extras: string[] = [...(MENU_TEMPLATES.find((t) => t.id === id)?.extras ?? [])]
  const first = extras.filter((to) => FIRST.includes(to))
  return [
    {
      id: 'home',
      title: '',
      items: items(
        [R.dashboard, ...first, R.quickOrder, R.orders, R.products, R.growSales, R.cash, ...extras.filter((to) => !first.includes(to))],
        'show',
      ),
    },
    { id: 'menu', title: 'Menu', items: items([R.combos], 'show') },
    { id: 'grow', title: 'Grow', items: items([R.games, R.offers, R.customerOffers, R.rewards], 'show') },
    { id: 'money', title: 'Money', items: items([R.reports, R.listeePay, R.payouts], 'show') },
    { id: 'customers', title: 'Customers', items: items([R.customers, R.qr], 'show') },
    { id: 'account', title: 'Shop and account', items: items([R.profile, R.gst, R.settings, R.staff, R.subscription], 'show') },
    {
      id: 'more-tools',
      title: 'More tools',
      items: [
        ...items(
          [
            ...SOME_SHOPS.filter((to) => !extras.includes(to)),
            R.rawStock,
            R.whatsapp,
            R.loyalty,
            R.aiAdvisor,
            R.analytics,
            R.reviews,
            R.personalLink,
            R.hiddenTransactions,
          ],
          'more',
        ),
        // Their work is done elsewhere (New bill, Customer offers) or not open yet.
        ...items([R.pos, R.redeem, R.alerts, R.notify, R.reels, R.followers], 'hide'),
      ],
    },
  ]
}
