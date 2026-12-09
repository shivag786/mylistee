import { useEffect } from 'react'
import { useLocation } from 'react-router-dom'
import { marketVisit, useStoreScope } from '@/features/store/storeScope'

/**
 * Remembers that this tab has been browsing listee.org (any page that is not a
 * shop page, outside store mode), so opening a shop afterwards never locks the
 * visitor into it — only a fresh visit by the shop's own link or QR does.
 */
export function MarketVisitTracker() {
  const { pathname } = useLocation()
  const store = useStoreScope()
  useEffect(() => {
    if (!store && !pathname.startsWith('/b/')) marketVisit.mark()
  }, [pathname, store])
  return null
}
