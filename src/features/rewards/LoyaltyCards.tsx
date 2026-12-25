import { Link } from 'react-router-dom'
import { Store } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { useStoreScope } from '@/features/store/storeScope'
import { LoyaltyJourney } from './LoyaltyJourney'
import { useLoyaltyCards } from './useRewards'

/** The loyalty card of each shop the customer orders from, the one they are in first. Nothing when there is none. */
export function LoyaltyCards() {
  const { data: cards } = useLoyaltyCards(useStoreScope()?.slug)
  if (!cards || cards.length === 0) return null

  return (
    <section aria-label="Loyalty cards" className="grid gap-4 lg:grid-cols-2">
      {cards.map(({ business, loyalty }) => (
        <div key={business.slug} className="space-y-2">
          <Link to={ROUTES.businessProfile(business.slug)} className="flex min-h-11 items-center gap-2.5 text-body font-bold text-foreground">
            <span className="grid size-8 shrink-0 place-items-center overflow-hidden rounded-lg bg-surface-muted">
              {business.logo ? <img src={business.logo} alt="" loading="lazy" className="size-full object-cover" /> : <Store className="size-4 text-primary" aria-hidden />}
            </span>
            <span className="truncate">{business.name}</span>
          </Link>
          <LoyaltyJourney loyalty={loyalty} compact />
        </div>
      ))}
    </section>
  )
}
