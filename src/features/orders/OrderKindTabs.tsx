import { Link } from 'react-router-dom'
import { useQuery } from '@tanstack/react-query'
import { Cake, CalendarDays, Receipt } from 'lucide-react'
import { apiClient } from '@/services/apiClient'
import { ROUTES } from '@/constants/routes'
import { useStoreScope } from '@/features/store/storeScope'
import { cn } from '@/utils/cn'

interface OrderCounts {
  orders: number
  cakes: number
  bookings: number
  hasCakes: boolean
  hasBookings: boolean
}

type Kind = 'orders' | 'cakes' | 'bookings'

/**
 * Orders | Cakes | Table bookings — one tap between the customer's three
 * lists. The number is what is still going on in each.
 */
export function OrderKindTabs({ active }: { active: Kind }) {
  // A shop's own link (store mode) shows only that shop's orders.
  const store = useStoreScope()
  const { data } = useQuery({
    queryKey: ['my-order-counts'],
    queryFn: () => apiClient.get<OrderCounts>('my/order-counts'),
    staleTime: 30_000,
    enabled: !store,
  })
  if (store) return null

  const tabs: { key: Kind; label: string; to: string; icon: typeof Receipt; count?: number; tone: string }[] = [
    { key: 'orders', label: 'Orders', to: ROUTES.orders, icon: Receipt, count: data?.orders, tone: 'bg-primary text-white' },
    { key: 'cakes', label: 'Cakes', to: ROUTES.cakeOrders, icon: Cake, count: data?.cakes, tone: 'bg-pink-600 text-white' },
    { key: 'bookings', label: 'Tables', to: ROUTES.bookings, icon: CalendarDays, count: data?.bookings, tone: 'bg-amber-600 text-white' },
  ]

  return (
    <nav role="tablist" aria-label="My orders" className="grid grid-cols-3 gap-1 rounded-full bg-black/5 p-1">
      {tabs.map((t) => {
        const on = t.key === active
        return (
          <Link
            key={t.key}
            to={t.to}
            replace
            role="tab"
            aria-selected={on}
            className={cn(
              'flex min-h-10 items-center justify-center gap-1.5 rounded-full px-2 text-caption font-bold transition',
              on ? `${t.tone} shadow-sm` : 'text-text-secondary hover:bg-white/70',
            )}
          >
            <t.icon className="size-4 shrink-0" aria-hidden />
            <span className="truncate">{t.label}</span>
            {!!t.count && (
              <span className={cn('grid min-w-5 place-items-center rounded-full px-1 text-[11px] leading-5', on ? 'bg-white/25' : 'bg-white text-foreground shadow-sm')}>
                {t.count}
              </span>
            )}
          </Link>
        )
      })}
    </nav>
  )
}
