import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { ShoppingBag, Star } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PublicBusiness } from '../publicTypes'
import { shopStatus } from '../shopStatus'
import { ShopContact } from './ShopContact'

/**
 * Top of a shop's page, in words: name, open or closed, where it is, and the
 * buttons to reach it. The cover shows only when the shop has one; anything
 * else it hasn't filled in is left out rather than shown empty.
 */
export function ShopHero({
  business,
  actions,
  onReviews,
  children,
}: {
  business: PublicBusiness
  actions?: ReactNode
  /** Opens the reviews when the rating is tapped. */
  onReviews: () => void
  /** Shown right under the name and status, on the first screen of any phone. */
  children?: ReactNode
}) {
  const reduce = useReducedMotion()
  const status = shopStatus(business)
  const pickup = !business.closedUntil && !business.ordersPaused && business.service.modes.includes('pickup')

  return (
    <motion.header
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className="space-y-3"
    >
      {business.coverUrl && (
        <img src={business.coverUrl} alt="" loading="lazy" className="h-32 w-full rounded-cover object-cover sm:h-44" />
      )}

      <div className="flex items-start justify-between gap-3">
        <h1 className="min-w-0 break-words text-heading font-extrabold leading-tight tracking-tight text-foreground">{business.name}</h1>
        {actions && <div className="shrink-0 pt-1">{actions}</div>}
      </div>

      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-caption font-medium text-text-secondary">
        {status && <Status open={status.open}>{[status.label, status.detail].filter(Boolean).join(' · ')}</Status>}
        {business.totalReviews > 0 && (
          <button type="button" onClick={onReviews} className="inline-flex items-center gap-1 font-semibold text-foreground">
            <Star className="size-4 fill-star text-star" aria-hidden />
            {business.averageRating.toFixed(1)}
            <span className="font-normal text-text-secondary underline underline-offset-2">({business.totalReviews})</span>
          </button>
        )}
        {business.category && <span>{business.category}</span>}
        {business.city && <span>{business.city}</span>}
        {pickup && (
          <span className="inline-flex items-center gap-1">
            <ShoppingBag className="size-3.5" aria-hidden />
            Pickup{business.service.prepMinutes ? ` · ~${business.service.prepMinutes} min` : ''}
          </span>
        )}
        {business.followersCount > 0 && (
          <span>
            {business.followersCount} {business.followersCount === 1 ? 'follower' : 'followers'}
          </span>
        )}
      </div>

      {children}

      <ShopContact business={business} />
    </motion.header>
  )
}

function Status({ open, children }: { open: boolean; children: ReactNode }) {
  return (
    <span className={cn('inline-flex items-center gap-1.5 font-bold', open ? 'text-success' : 'text-destructive')}>
      <span className="size-2 rounded-full bg-current" aria-hidden />
      <span>{children}</span>
    </span>
  )
}
