import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Lock, Printer } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'
import type { AdvisorKind, AdvisorStarter } from '@/features/owner/services/aiAdvisorService'

/**
 * Shown while a shop has too few orders for AI to learn from: why there are
 * only a few ideas, how many bills are left to unlock more, and the way there.
 */
export function StarterIdeasNote({
  starter,
  kind,
}: {
  starter: AdvisorStarter
  kind: AdvisorKind
}) {
  const reduce = useReducedMotion()
  if (!starter.active) return null

  const more = starter.ordersNeeded - starter.orders
  const bills = `${more} more ${more === 1 ? 'bill' : 'bills'}`
  const growth = kind === 'growth'

  return (
    <motion.section
      aria-label="Unlock more AI ideas"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col gap-4 rounded-card border border-warning/40 bg-warning-soft p-4 sm:flex-row sm:items-center"
    >
      <span className="hidden size-11 shrink-0 place-items-center rounded-full bg-warning text-warning-foreground sm:grid">
        <Lock className="size-5" aria-hidden />
      </span>
      <div className="min-w-0 flex-1 space-y-2">
        <p className="text-body font-bold text-foreground">
          {growth
            ? 'Who should AI call back? It can’t see your customers yet'
            : 'No sales yet, so how can AI know what sells?'}
        </p>
        <p className="text-caption text-foreground">
          {growth
            ? `Make ${bills} on Listee and add the customer’s mobile number. Then AI can tell you who to bring back and how.`
            : starter.left > 0
              ? `You get ${starter.total} starter ideas from your menu (${starter.left} left). Make ${bills} on Listee and AI gives you ideas from your own sales.`
              : `Your ${starter.total} starter ideas are used. Make ${bills} on Listee and AI gives you ideas from your own sales.`}
        </p>
        <div className="flex items-center gap-2">
          <span className="flex gap-1" aria-hidden>
            {Array.from({ length: starter.ordersNeeded }, (_, i) => (
              <span
                key={i}
                className={cn(
                  'h-2 w-8 rounded-full',
                  i < starter.orders ? 'bg-success' : 'bg-foreground/15',
                )}
              />
            ))}
          </span>
          <span className="text-small font-semibold text-foreground">
            {starter.orders} of {starter.ordersNeeded} bills
          </span>
        </div>
      </div>
      <Link
        to={ROUTES.owner.quickOrder}
        className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-button bg-foreground px-5 text-caption font-bold text-background focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Printer className="size-4" aria-hidden /> Make a bill
      </Link>
    </motion.section>
  )
}
