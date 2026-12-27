import { Link } from 'react-router-dom'
import { MapPin } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import type { Business } from '@/features/businesses/types'
import { cn } from '@/utils/cn'
import { formatCurrency, formatDistance } from '@/utils/format'
import { areaText, hoursText, offersText } from './text'

export interface ShopCardProps {
  shop: Business
  /** Show how far it is (the visitor asked for shops near them). */
  near: boolean
  onCategory: (category: string) => void
}

const CARD = 'group relative min-w-0 border border-mkt-line bg-surface transition duration-200 hover:-translate-y-[3px] hover:shadow-[0_14px_26px_-14px_var(--mkt-deep)]'

/** The shop's name; the whole card opens the shop. */
function Name({ shop, className }: { shop: Business; className?: string }) {
  return (
    <h4 className={cn(className, 'font-heading font-extrabold leading-tight [overflow-wrap:anywhere]')}>
      <Link to={ROUTES.businessProfile(shop.slug)} className="text-foreground after:absolute after:inset-0 after:content-['']">
        {shop.name}
      </Link>
    </h4>
  )
}

function Category({ shop, onCategory }: Pick<ShopCardProps, 'shop' | 'onCategory'>) {
  if (!shop.category) return null
  return (
    <button
      type="button"
      onClick={() => onCategory(shop.category!)}
      aria-label={`Show only ${shop.category}`}
      className="relative z-[1] self-start rounded-[8px] bg-mkt-tint px-[9px] py-1 text-[13px] font-semibold text-mkt-tint-ink"
    >
      {shop.category}
    </button>
  )
}

function Where({ shop, near }: Pick<ShopCardProps, 'shop' | 'near'>) {
  return (
    <span className="flex gap-[5px] text-[14px] leading-snug text-text-secondary">
      <MapPin className="mt-0.5 size-[15px] shrink-0" strokeWidth={2.2} aria-hidden />
      <span className="line-clamp-2">
        {near && shop.distanceMeters !== null && <b className="font-semibold text-foreground">{formatDistance(shop.distanceMeters)} </b>}
        {areaText(shop)}
      </span>
    </span>
  )
}

function Hours({ shop }: { shop: Business }) {
  const text = hoursText(shop)
  if (!text) return null
  return (
    <span className={cn('inline-flex items-center gap-1.5 text-[13px] font-semibold', shop.isOpen ? 'text-mkt-link' : 'text-text-secondary')}>
      <span className={cn('size-2 shrink-0 rounded-full border-2 border-current', shop.isOpen && 'bg-current')} aria-hidden />
      {text}
    </span>
  )
}

/** The dish the search found here, with its price. */
function Hit({ shop }: { shop: Business }) {
  const dish = shop.matchedItems?.[0]
  if (!dish) return null
  return (
    <span className="self-start rounded-[8px] bg-mkt-ticket px-[9px] py-1 text-[14px] font-semibold text-mkt-on-gold">
      {dish.name} {formatCurrency(dish.price)}
    </span>
  )
}

/** A shop with a dish photo. */
export function PhotoShopCard({ shop, near, onCategory }: ShopCardProps) {
  const offers = offersText(shop)
  return (
    <article className={cn(CARD, 'flex flex-col overflow-hidden rounded-[20px]')}>
      <div className="relative aspect-[5/4] overflow-hidden bg-mkt-sand">
        <img src={shop.matchedItems?.[0]?.imageUrl ?? shop.previewImage!} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" />
        {shop.spinAvailable && <span className="absolute bottom-2.5 left-2.5 rounded-[8px] bg-gold px-[9px] py-1 text-[13px] font-semibold text-mkt-on-gold">Free spin</span>}
      </div>
      <div className="flex flex-1 flex-col gap-1.5 px-[13px] pb-3.5 pt-3">
        <Name shop={shop} className="text-[17px]" />
        <Category shop={shop} onCategory={onCategory} />
        <Where shop={shop} near={near} />
        <Hit shop={shop} />
        <span className="mt-auto flex flex-wrap items-center gap-x-2.5 gap-y-[3px]">
          <Hours shop={shop} />
          {offers && <span className="text-[13px] font-semibold text-premium">{offers}</span>}
        </span>
      </div>
    </article>
  )
}

/** A shop without one: a short row with its round logo. */
export function PlainShopCard({ shop, near, onCategory }: ShopCardProps) {
  const offers = offersText(shop)
  return (
    <article className={cn(CARD, 'flex items-start gap-3.5 rounded-[18px] px-4 py-3.5')}>
      {shop.logo && <img src={shop.logo} alt="" loading="lazy" decoding="async" className="size-[54px] shrink-0 rounded-full border border-mkt-line object-cover" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1.5">
        <Name shop={shop} className="text-[18px]" />
        <Where shop={shop} near={near} />
        <span className="flex flex-wrap items-center gap-x-3 gap-y-[5px]">
          <Category shop={shop} onCategory={onCategory} />
          <Hours shop={shop} />
          {offers && <span className="text-[13px] font-semibold text-premium">{offers}</span>}
        </span>
        <Hit shop={shop} />
      </div>
    </article>
  )
}
