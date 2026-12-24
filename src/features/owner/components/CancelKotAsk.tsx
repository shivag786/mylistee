import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { AnimatePresence, motion } from 'framer-motion'
import { Printer } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { MESSAGES } from '@/constants/messages'
import { cancelKotWaiting, type Order } from '@/features/owner/orderTypes'
import { usePrintOrder } from '@/features/pos/usePrintOrder'
import { apiClient } from '@/services/apiClient'
import { ApiError } from '@/types/api'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'

/**
 * The orange label after food is cancelled: print a cancel KOT, yes or no? It
 * waits on the screen while more is cancelled, and one answer covers it all.
 * The answer is kept with the bill, so it never comes back for the same food.
 */
export function CancelKotAsk({
  order,
  name,
  className,
}: {
  order: Order
  /** Which bill, where more than one is on the screen. */
  name?: string
  className?: string
}) {
  const qc = useQueryClient()
  const print = usePrintOrder()
  const [busy, setBusy] = useState<'yes' | 'no' | null>(null)
  const waiting = cancelKotWaiting(order)
  const count = waiting.reduce((n, c) => n + c.quantity, 0)

  async function answer(yes: boolean) {
    setBusy(yes ? 'yes' : 'no')
    try {
      // Not printed (printer off): the question stays.
      if (yes && !(await print(order, 'kot-cancel'))) return
      await apiClient.post<Order>(`business/orders/${order.id}/cancel-kot`, {
        printed: yes,
        upTo: waiting.reduce((m, c) => (c.at > m ? c.at : m), ''),
      })
      await qc.invalidateQueries({ queryKey: ['owner'] })
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    } finally {
      setBusy(null)
    }
  }

  return (
    <AnimatePresence initial={false}>
      {count > 0 && (
        <motion.div
          key="ask"
          role="status"
          initial={{ opacity: 0, y: -8 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.97 }}
          className={cn(
            'flex flex-wrap items-center gap-2 rounded-2xl border-2 border-warning bg-warning px-3 py-2 text-warning-foreground',
            className,
          )}
        >
          <Printer className="size-5 shrink-0" aria-hidden />
          <div className="min-w-32 flex-1">
            <p className="text-body font-extrabold leading-tight">
              {name ? `${name} · ` : ''}
              {count} {count === 1 ? 'item' : 'items'} cancelled. Print KOT?
            </p>
            <p className="line-clamp-2 text-small font-semibold">
              {waiting.map((c) => `${c.quantity} × ${c.name}`).join(', ')}
            </p>
          </div>
          <div className="flex gap-1.5">
            <Button
              size="sm"
              variant="outline"
              className="min-w-14 bg-surface text-foreground"
              disabled={busy !== null}
              isLoading={busy === 'no'}
              onClick={() => void answer(false)}
            >
              No
            </Button>
            <Button
              size="sm"
              className="min-w-14 bg-foreground text-background hover:bg-foreground/90"
              disabled={busy !== null}
              isLoading={busy === 'yes'}
              onClick={() => void answer(true)}
            >
              Yes
            </Button>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
