import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router-dom'
import { AnimatePresence } from 'framer-motion'
import { AppBar } from '@/components/navigation/AppBar'
import { BottomNav } from '@/components/navigation/BottomNav'
import { PageTransition } from '@/components/motion/PageTransition'
import { SuspenseOutlet } from '@/app/PageLoader'
import { GlobalCartBar } from '@/features/orders/GlobalCartBar'
import { LegalFooter } from '@/components/navigation/LegalFooter'
import { GetAppBar } from '@/features/pwa/GetAppBar'
import { LocationProvider } from '@/features/location/LocationProvider'
import { keepsShop, storeScope, useStoreScope } from '@/features/store/storeScope'
import { StoreAppBar } from '@/features/store/StoreChrome'

/**
 * Shell for the customer-facing app: fixed app bar, scrollable content with
 * page transitions, and a thumb-reachable bottom navigation (document/phase/06).
 */
export function CustomerLayout() {
  const location = useLocation()
  // The shop the customer is in (any shop, however they arrived). Orders,
  // wallet, account and Explore more keep it; home, nearby, deals and search
  // leave it — nothing is ever locked.
  const store = useStoreScope()
  const keep = keepsShop(location.pathname)
  useEffect(() => {
    if (!storeScope.get()) return
    if (keep) storeScope.touch()
    else storeScope.leave()
  }, [location.pathname, keep])

  // Wraps the whole customer shell so the header chip and every shop list read
  // the same fix — two useUserLocation instances would prompt separately.
  return (
    <LocationProvider>
      <div className="flex min-h-dvh flex-col overflow-x-clip bg-background">
        {store && keep ? <StoreAppBar scope={store} /> : <AppBar />}
        <main id="main-content" className="app-container flex-1 py-4 pb-24 sm:py-6 lg:pb-12">
          <AnimatePresence mode="wait">
            <PageTransition key={location.pathname}>
              <SuspenseOutlet>
                <Outlet />
              </SuspenseOutlet>
            </PageTransition>
          </AnimatePresence>
        </main>
        <LegalFooter />
        <GlobalCartBar />
        <GetAppBar />
        <BottomNav />
      </div>
    </LocationProvider>
  )
}
