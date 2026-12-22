import { Link, useLocation } from 'react-router-dom'
import { ClipboardList } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { useAppConfig } from '@/hooks/useAppConfig'
import { isOwnerModuleEnabled } from '@/features/owner/ownerNav'
import { cn } from '@/utils/cn'
import { useOwnerOrderAlerts } from '../hooks/useOwnerOrderAlerts'
import { useOwnerOrders } from '../hooks/useOrders'

/**
 * Keeps the new-order watcher running on every owner page (rings and toasts a
 * new order). Renders nothing; mount once in the owner shell.
 */
export function OrderAlertsWatcher() {
  useOwnerOrderAlerts()
  return null
}

/**
 * Orders, at the top of the screen (no floating button): lights up red with
 * the count of new orders still waiting to be accepted, else shows how many
 * are open. Shares the active-orders poll, so it costs no extra request.
 */
export function OrdersPill({ className }: { className?: string }) {
  const { data } = useOwnerOrders('active')
  const { data: config } = useAppConfig()
  const location = useLocation()
  if (!isOwnerModuleEnabled(config?.ownerModules, 'orders')) return null

  const today = new Date().toDateString()
  const fresh =
    data?.filter((o) => o.status === 'placed' && new Date(o.placedAt ?? o.createdAt ?? 0).toDateString() === today).length ?? 0
  const open = data?.length ?? 0
  const here = location.pathname.startsWith(ROUTES.owner.quickOrder)
  // Live orders are worked in Quick order: a new table order on the table
  // board, anything else on the pickup board.
  const freshTable = data?.some((o) => o.status === 'placed' && o.serviceType === 'dine_in') ?? false
  const freshOther = data?.some((o) => o.status === 'placed' && o.serviceType !== 'dine_in') ?? false
  const to = `${ROUTES.owner.quickOrder}?${freshTable && !freshOther ? 'mode=dine_in' : 'board=1'}`

  return (
    <Link
      to={to}
      aria-label={fresh ? `${fresh} new ${fresh === 1 ? 'order' : 'orders'}` : `Orders — ${open} open`}
      aria-current={here ? 'page' : undefined}
      className={cn(
        'relative inline-flex h-9 shrink-0 items-center gap-1.5 rounded-full px-3 text-caption font-bold transition-colors',
        fresh ? 'animate-pulse bg-primary text-primary-foreground' : here ? 'bg-foreground text-background' : 'bg-surface-muted text-foreground hover:bg-surface-muted/70',
        className,
      )}
    >
      <ClipboardList className="size-4" aria-hidden />
      <span className={fresh ? undefined : "hidden sm:inline"}>{fresh ? `${fresh} new` : "Orders"}</span>
      {!fresh && open > 0 && <span className="rounded-full bg-background/80 px-1.5 text-[11px] text-foreground">{open}</span>}
    </Link>
  )
}
