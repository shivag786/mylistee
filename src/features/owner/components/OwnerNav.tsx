import { TabBar } from '@/components/navigation/TabBar'
import { OWNER_MOBILE_NAV, visibleOwnerNav } from '@/features/owner/ownerNav'
import { useAppConfig } from '@/hooks/useAppConfig'
import { layoutForCategory, ownerMenuStateFor } from '@/features/owner/ownerMenuLayout'
import { useOwnerBusiness } from '@/features/owner/hooks/useOwner'

/**
 * Bottom navigation for the business-owner app on mobile. On desktop the sidebar
 * (OwnerLayout) takes over, so this is hidden at `lg`. Plan & billing lives on
 * the dashboard/profile on mobile; it's on the sidebar for desktop.
 */
export function OwnerNav() {
  const { data: config } = useAppConfig()
  const { data: business } = useOwnerBusiness()
  const { layout } = layoutForCategory(config?.ownerMenu, business?.category?.slug)
  // Pages the admin hid or locked (Menu position) leave the bottom bar too.
  const items = visibleOwnerNav(OWNER_MOBILE_NAV, config?.ownerModules)
    .filter((item) => ownerMenuStateFor(item.to, layout) === 'show')
    .map(
    ({ to, shortLabel, icon }) => ({ to, label: shortLabel, icon }),
  )

  return <TabBar items={items} label="Business navigation" id="owner-tab" />
}
