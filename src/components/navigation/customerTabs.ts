import { Gift, Home, ReceiptIndianRupee, UtensilsCrossed, LayoutGrid } from 'lucide-react'
import { REWARDS_NAME } from '@/constants/rewardsName'
import { ROUTES } from '@/constants/routes'
import type { StoreScope } from '@/features/store/storeScope'
import type { TabBarItem } from './TabBar'

/**
 * The one customer menu — the same four tabs whether the customer came from
 * listee.org or a shop's own link. Only the first tab changes: inside a shop it
 * is that shop's Menu, outside it is Home. Everything else (nearby, favourites,
 * deals, account, help) lives under Explore more.
 */
export function customerTabs(shop: StoreScope | null, homePath: string): TabBarItem[] {
  return [
    shop
      ? { to: ROUTES.businessProfile(shop.slug), label: 'Menu', icon: UtensilsCrossed }
      : { to: homePath, label: 'Home', icon: Home, end: true },
    { to: ROUTES.orders, label: 'Orders', icon: ReceiptIndianRupee, also: [ROUTES.cakeOrders, ROUTES.bookings] },
    { to: ROUTES.wallet, label: REWARDS_NAME, icon: Gift },
    { to: ROUTES.more, label: 'Explore more', icon: LayoutGrid, also: [ROUTES.profile, ROUTES.favorites, ROUTES.notifications] },
  ]
}
