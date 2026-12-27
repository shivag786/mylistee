import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Skeleton } from '@/components/feedback/Skeleton'
import { ROUTES } from '@/constants/routes'
import { useGstMonth } from '@/features/owner/gst'
import { useAccess } from '@/features/owner/staffAccess'
import { usePosBilling } from '@/features/pos/upi'
import { formatAmount } from '@/utils/format'

/** GST collected this month, for a shop that charges it. */
export function GstMonthCard() {
  const reduce = useReducedMotion()
  const { isStaff } = useAccess()
  const billing = usePosBilling()
  const on = !isStaff && Boolean(billing.data?.available && billing.data.gstEnabled)
  const { data, isLoading } = useGstMonth(on)
  if (!on || (!data && !isLoading)) return null

  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }}>
      <Card className="flex flex-wrap items-center gap-x-8 gap-y-4">
        <div className="min-w-0 flex-1 basis-56">
          <h2 className="text-body font-semibold text-text-secondary">GST this month</h2>
          {data ? (
            <>
              <p className="text-title font-bold tabular-nums text-foreground">{formatAmount(data.cgst + data.sgst)}</p>
              <p className="flex flex-wrap gap-x-5 text-caption tabular-nums text-text-secondary">
                <span>CGST {formatAmount(data.cgst)}</span>
                <span>SGST {formatAmount(data.sgst)}</span>
              </p>
            </>
          ) : (
            <Skeleton className="mt-2 h-12 w-40 rounded-xl" />
          )}
        </div>
        <div className="flex w-full gap-3 sm:w-auto">
          <Button asChild size="md" className="flex-1 whitespace-nowrap">
            <Link to={`${ROUTES.owner.reports}?ready=1`}>GST report</Link>
          </Button>
          <Button asChild size="md" variant="outline" className="flex-1 whitespace-nowrap">
            <Link to={ROUTES.owner.gst}>GST settings</Link>
          </Button>
        </div>
      </Card>
    </motion.div>
  )
}
