import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { Receipt } from 'lucide-react'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { OrderHistoryCard } from '@/features/orders/OrderHistoryCard'
import { OrderKindTabs } from '@/features/orders/OrderKindTabs'
import { useCustomerOrders } from '@/features/orders/useCustomerOrders'
import { ROUTES } from '@/constants/routes'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'
import type { Order } from '@/features/owner/orderTypes'
import { useStoreScope } from '@/features/store/storeScope'

type Range = 'today' | 'all'

function orderTime(o: Order): number {
  const d = new Date(o.createdAt ?? o.placedAt ?? 0).getTime()
  return Number.isNaN(d) ? 0 : d
}

function isToday(o: Order): boolean {
  const raw = o.createdAt ?? o.placedAt
  if (!raw) return false
  const d = new Date(raw)
  if (Number.isNaN(d.getTime())) return false
  const now = new Date()
  return (
    d.getFullYear() === now.getFullYear() &&
    d.getMonth() === now.getMonth() &&
    d.getDate() === now.getDate()
  )
}

export function OrdersHistoryPage() {
  usePageTitle('My orders')
  const navigate = useNavigate()
  const { data, isLoading, isError, refetch } = useCustomerOrders()
  const [range, setRange] = useState<Range>('all')
  // In store mode only this shop's orders show — never another shop's name.
  const store = useStoreScope()

  const mine = useMemo(
    () => (store ? (data ?? []).filter((o) => o.businessSlug === store.slug) : (data ?? [])),
    [data, store],
  )

  // Newest first, then optional "today" filter.
  const orders = useMemo(() => {
    const sorted = [...mine].sort((a, b) => orderTime(b) - orderTime(a))
    return range === 'today' ? sorted.filter(isToday) : sorted
  }, [mine, range])

  const total = mine.length

  return (
    <div className="min-w-0 space-y-5">
      <OrderKindTabs active="orders" />
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">My orders</h1>
          <p className="text-caption text-text-secondary">Your orders, newest first.</p>
        </div>

        <div className="inline-flex rounded-full border border-border bg-surface p-0.5">
          {(['today', 'all'] as const).map((r) => (
            <button
              key={r}
              type="button"
              onClick={() => setRange(r)}
              className={cn(
                'rounded-full px-3 py-1 text-caption font-medium capitalize transition-colors',
                range === r ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:text-foreground',
              )}
            >
              {r}
            </button>
          ))}
        </div>
      </header>

      {isLoading ? (
        <div className="flex min-h-[40dvh] items-center justify-center">
          <Spinner size={32} label="Loading orders" />
        </div>
      ) : isError ? (
        <ErrorState onRetry={() => void refetch()} />
      ) : orders.length === 0 ? (
        <EmptyState
          icon={<Receipt className="size-7" />}
          title={range === 'today' && total > 0 ? 'No orders today' : 'No orders yet'}
          description={
            range === 'today' && total > 0
              ? 'Switch to “All” to see earlier orders.'
              : 'When you place an order, it shows up here.'
          }
          actionLabel={range === 'today' && total > 0 ? undefined : store ? 'See the menu' : 'Explore shops'}
          onAction={
            range === 'today' && total > 0
              ? undefined
              : () => navigate(store ? ROUTES.businessProfile(store.slug) : ROUTES.home)
          }
        />
      ) : (
        <Stagger className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {orders.map((order) => (
            <StaggerItem key={order.id} className="min-w-0">
              <OrderHistoryCard order={order} />
            </StaggerItem>
          ))}
        </Stagger>
      )}
    </div>
  )
}
