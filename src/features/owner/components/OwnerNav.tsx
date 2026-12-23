import { TabBar } from '@/components/navigation/TabBar'
import { bottomTabs } from '@/features/owner/dailyMenu'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'

/**
 * Bottom navigation for the business-owner app on phones and tablets: the daily
 * pages and More, which holds every other page. The sidebar (OwnerLayout) takes
 * over at `lg`.
 */
export function OwnerNav() {
  return <TabBar items={bottomTabs(useOwnerMenu())} label="Business navigation" id="owner-tab" />
}
