import type { ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Armchair, MessageCircle, Navigation, Phone, ShoppingBag, Star } from 'lucide-react'
import { ExpandableText } from '@/components/data/ExpandableText'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'
import { formatClockTime as formatTime } from '@/utils/format'
import type { PublicBusiness } from '../publicTypes'

/** Google Maps for the shop's pin, or its written address. */
function mapsUrl(business: PublicBusiness): string | null {
  const place =
    business.latitude != null && business.longitude != null ? `${business.latitude},${business.longitude}` : business.address
  return place ? `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(place)}` : null
}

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
  const hasHours = Boolean(business.openingTime && business.closingTime)
  const allDay = hasHours && business.openingTime === business.closingTime
  const maps = mapsUrl(business)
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
        {business.closedUntil ? (
          <Status open={false}>
            Band hai · {new Date(business.closedUntil).toLocaleString('en-IN', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit' })} tak
          </Status>
        ) : (
          hasHours && (
            <Status open={business.isOpen}>
              {allDay
                ? '24 ghante khula'
                : business.isOpen
                  ? `Khula hai · ${formatTime(business.closingTime!)} tak`
                  : `Band hai · ${formatTime(business.openingTime!)} par khulega`}
            </Status>
          )
        )}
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

      {business.description && <ExpandableText text={business.description} limit={110} />}

      <div className="flex flex-wrap gap-2">
        {maps && <Action icon={<Navigation />} label="Raasta" href={maps} />}
        {business.phone && <Action icon={<Phone />} label="Call" href={`tel:${business.phone}`} />}
        {business.whatsapp && <Action icon={<MessageCircle />} label="WhatsApp" href={`https://wa.me/${business.whatsapp.replace(/\D/g, '')}`} />}
        {business.tableBooking && <Action icon={<Armchair />} label="Table book karo" href={`${ROUTES.businessProfile(business.slug)}/book`} />}
      </div>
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

function Action({ icon, label, href }: { icon: ReactNode; label: string; href: string }) {
  const outside = href.startsWith('http')
  return (
    <a
      href={href}
      target={outside ? '_blank' : undefined}
      rel={outside ? 'noreferrer' : undefined}
      className="inline-flex h-11 items-center gap-1.5 rounded-button border border-border bg-surface px-3.5 text-caption font-semibold text-foreground transition-colors hover:bg-surface-muted [&_svg]:size-4"
    >
      {icon}
      {label}
    </a>
  )
}
