import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { BellRing, ChevronRight } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { SkeletonList } from '@/components/feedback/skeletons'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ROUTES } from '@/constants/routes'
import { useCountUp } from '@/hooks/useCountUp'
import { useToday } from './useToday'

/** Today in three numbers. Orders waiting to be accepted always show here, never only in the details. */
export function TodaySummary() {
  const { data, isLoading, isError, refetch } = useToday()
  const sales = useCountUp(Math.round(data?.money?.sales ?? 0))

  if (isLoading) return <SkeletonList rows={1} />
  if (isError || !data) return <ErrorState onRetry={() => void refetch()} />

  const waiting = data.live.waiting
  const cells = [
    { label: 'Bills', value: data.bills.total },
    data.customers
      ? { label: 'Shop visits', value: data.customers.visitsToday }
      : { label: 'Open bills', value: data.live.openBills },
  ]

  return (
    <div className="space-y-3">
      {waiting > 0 && (
        <motion.div initial={{ opacity: 0, y: -8 }} animate={{ opacity: 1, y: 0 }}>
          <Link
            to={`${ROUTES.owner.orders}?source=customer`}
            className="flex min-h-14 items-center gap-3 rounded-card bg-primary-active px-5 py-3 font-bold text-primary-foreground"
          >
            <BellRing className="size-5 shrink-0" aria-hidden />
            <span className="flex-1">
              {waiting === 1 ? '1 order is waiting' : `${waiting} orders are waiting`}. Accept now.
            </span>
            <ChevronRight className="size-5 shrink-0" aria-hidden />
          </Link>
        </motion.div>
      )}
      <Card className="grid grid-cols-2 gap-4 sm:grid-cols-3" aria-label="Today">
        {data.money?.sales !== undefined && (
          <div className="col-span-2 sm:col-span-1">
            <p className="text-caption font-semibold text-text-secondary">Sales today</p>
            <p className="text-heading font-extrabold text-foreground">
              ₹{sales.toLocaleString('en-IN')}
            </p>
          </div>
        )}
        {cells.map((c) => (
          <div key={c.label}>
            <p className="text-caption font-semibold text-text-secondary">{c.label}</p>
            <p className="text-title font-extrabold text-foreground">
              {c.value.toLocaleString('en-IN')}
            </p>
          </div>
        ))}
      </Card>
    </div>
  )
}
