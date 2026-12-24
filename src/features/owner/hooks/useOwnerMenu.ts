import { useLocation } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { shortMenu, type ShortMenu } from '@/features/owner/dailyMenu'
import { useMenuStars } from '@/features/owner/menuStars'
import { arrangeOwnerNav, layoutForCategory, ownerMenuStateFor, type OwnerMenuState } from '@/features/owner/ownerMenuLayout'
import { OWNER_NAV, visibleOwnerNav } from '@/features/owner/ownerNav'
import { useAccess } from '@/features/owner/staffAccess'
import { useAppConfig } from '@/hooks/useAppConfig'
import { useOwnerBusiness } from './useOwner'

/** This shop's menu, for the sidebar, the phone's tabs and the More page alike. */
export function useOwnerMenu(): ShortMenu & { pageState: OwnerMenuState } {
  const { pathname } = useLocation()
  const { data: business } = useOwnerBusiness()
  const { data: config } = useAppConfig()
  const stars = useMenuStars()
  // Staff see only the pages the owner ticked for them.
  const { canOpen } = useAccess()
  // Custom cakes show only where the admin allows it for the shop's category.
  const nav = visibleOwnerNav(OWNER_NAV, config?.ownerModules).filter(
    (item) => canOpen(item.to) && (item.to !== ROUTES.owner.cakes || business?.customCakes?.available !== false),
  )
  // Menu position (admin): the menu made for this shop's category, else the one for every shop.
  const { layout } = layoutForCategory(config?.ownerMenu, business?.category?.slug)
  return { ...shortMenu(arrangeOwnerNav(nav, layout), stars), pageState: canOpen(pathname) ? ownerMenuStateFor(pathname, layout) : 'hide' }
}
