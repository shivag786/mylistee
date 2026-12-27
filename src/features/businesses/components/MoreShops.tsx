import { Link } from 'react-router-dom'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { ROUTES } from '@/constants/routes'
import type { ShopSeo } from '../publicTypes'

const LINK =
  'inline-flex min-h-11 items-center rounded-full border border-border bg-surface px-4 text-caption font-semibold text-foreground outline-none transition-colors hover:border-primary focus-visible:ring-2 focus-visible:ring-primary'

/** The end of a shop's page: other shops of the city (none where the shop keeps to itself), and Listee's home. */
export function MoreShops({ city, shops }: { city?: string | null; shops: ShopSeo['moreShops'] }) {
  return (
    <nav aria-label="More on Listee" className="border-t border-border pt-5">
      {shops.length > 0 && (
        <h2 className="mb-3 text-body font-bold text-foreground">More shops{city ? ` in ${city}` : ''}</h2>
      )}
      <Stagger className="flex flex-wrap gap-2">
        {shops.map((s) => (
          <StaggerItem key={s.slug} className="max-w-full">
            <Link to={ROUTES.businessProfile(s.slug)} className={LINK}>
              <span className="truncate">{s.name}</span>
            </Link>
          </StaggerItem>
        ))}
        <StaggerItem>
          <Link to={ROUTES.home} className={LINK}>
            Listee home
          </Link>
        </StaggerItem>
      </Stagger>
    </nav>
  )
}
