import { useCustomerHomePath } from '@/features/landing/homeEntry'
import { useStoreScope } from '@/features/store/storeScope'
import { TabBar } from './TabBar'
import { customerTabs } from './customerTabs'

/** Menu/Home · Orders · Rewards · Explore more — see customerTabs. */
export function BottomNav() {
  // While `/` is the landing page, "Home" means the shop feed at /explore.
  const homePath = useCustomerHomePath()
  const shop = useStoreScope()
  return <TabBar items={customerTabs(shop, homePath)} label="Primary" id="customer-tab" />
}
