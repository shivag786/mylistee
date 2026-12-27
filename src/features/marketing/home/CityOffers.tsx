import { Link } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import type { Business } from '@/features/businesses/types'
import type { ComboDeal } from '@/features/combos/types'
import type { CouponTicket, HeroDish } from '@/features/home/homeService'
import { formatCurrency } from '@/utils/format'
import { Reveal } from '../ui'
import { useCityCombos, useCityDishes, useCoupons, useCravings, useShopOfTheDay } from './homeData'
import { H2_SMALL } from './parts'
import { areaText, dishLabel, ticketText, whenText } from './text'

/** The part of the page a city with only a few shops leaves out: cravings, coupons, combos and the featured shop. */
export function CityOffers({ city, shops, onSearch }: { city: string; shops: Business[]; onSearch: (word: string) => void }) {
  const { data: cravings = [] } = useCravings(city, true)
  const { data: coupons = [] } = useCoupons(city, true)
  const { data: combos = [] } = useCityCombos(city, true)
  const { data: dishes = [] } = useCityDishes(city, true)
  const { data: star } = useShopOfTheDay(city, true)
  const takesOrders = (slug: string) => shops.some((b) => b.slug === slug && !b.ordersPaused)

  return (
    <>
      {cravings.length > 0 && (
        <Reveal>
          <h2 className={`${H2_SMALL} mb-4`}>What are you craving?</h2>
          <div className="grid grid-cols-4 gap-x-2.5 gap-y-4 sm:grid-cols-[repeat(auto-fit,minmax(72px,1fr))]">
            {cravings.map((c) => (
              <button key={c.word} type="button" onClick={() => onSearch(c.word)} className="group text-center text-[15px] font-semibold text-foreground">
                <span className="mx-auto mb-2 block aspect-square w-full max-w-28 overflow-hidden rounded-full border border-mkt-line bg-surface">
                  <img src={c.imageUrl} alt="" loading="lazy" decoding="async" className="size-full object-cover transition duration-300 group-hover:scale-110" />
                </span>
                {c.name}
              </button>
            ))}
          </div>
        </Reveal>
      )}

      {(coupons.length > 0 || combos.length > 0 || dishes.length > 0) && (
        <section id="offers" className="flex scroll-mt-4 flex-col gap-11">
          {coupons.length > 0 && (
            <Reveal>
              <h2 className={`${H2_SMALL} mb-4`}>Coupons you can use today</h2>
              <div className="-mx-[18px] flex snap-x snap-mandatory scroll-px-[18px] gap-3.5 overflow-x-auto px-[18px] [scrollbar-width:none] md:mx-0 md:grid md:grid-cols-[repeat(auto-fit,minmax(250px,1fr))] md:overflow-visible md:px-0">
                {coupons.map((t, i) => (
                  <Ticket key={`${t.business.slug}-${t.kind}-${t.code ?? i}`} ticket={t} />
                ))}
              </div>
            </Reveal>
          )}
          {(combos.length > 0 || dishes.length > 0) && (
            <Reveal>
              <h2 className={`${H2_SMALL} mb-4`}>Combos and today’s specials</h2>
              {combos.length > 0 && (
                <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,310px),1fr))] gap-3.5">
                  {combos.map((c) => (
                    <ComboCard key={c.id} combo={c} canOrder={takesOrders(c.business.slug)} />
                  ))}
                </div>
              )}
              {dishes.length > 0 && (
                <div className="mt-3.5 grid grid-cols-2 gap-3.5 lg:grid-cols-4">
                  {dishes.map((d) => (
                    <DishCard key={d.id} dish={d} />
                  ))}
                </div>
              )}
            </Reveal>
          )}
        </section>
      )}

      {star && <ShopOfTheDay shop={star} />}
    </>
  )
}

function Ticket({ ticket }: { ticket: CouponTicket }) {
  const { rule, foot, link } = ticketText(ticket)
  return (
    <article className="relative flex shrink-0 basis-[76%] snap-start flex-col overflow-hidden rounded-[18px] bg-mkt-ticket sm:basis-[44%] md:basis-auto">
      <div className="flex flex-1 flex-col gap-[3px] px-[18px] pb-[13px] pt-[17px]">
        <b className="font-heading text-[31px] font-black leading-[1.05]">{ticket.label}</b>
        <span className="text-[15px] font-medium">{rule}</span>
        <span className="mt-[3px] text-[14px] text-foreground/75">
          {ticket.business.name}
          {ticket.kind === 'code' && ticket.endsAt && `, till ${whenText(ticket.endsAt)}`}
        </span>
      </div>
      <div className="relative flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 border-t-2 border-dashed border-mkt-ticket-edge px-[18px] pb-[13px] pt-[11px] text-[14px]">
        <span aria-hidden className="absolute -left-[9px] -top-2.5 size-[18px] rounded-full bg-background" />
        <span aria-hidden className="absolute -right-[9px] -top-2.5 size-[18px] rounded-full bg-background" />
        <span className="font-semibold">{foot}</span>
        <Link to={ROUTES.businessProfile(ticket.business.slug)} className="py-1.5 font-semibold text-mkt-link underline underline-offset-2">{link}</Link>
      </div>
    </article>
  )
}

function ComboCard({ combo, canOrder }: { combo: ComboDeal; canOrder: boolean }) {
  const image = combo.imageUrl ?? combo.items.find((i) => i.imageUrl)?.imageUrl
  const saves = combo.savings > 0 ? formatCurrency(combo.savings) : null
  return (
    <article className="flex overflow-hidden rounded-[20px] border border-mkt-line bg-surface">
      {image && <img src={image} alt="" loading="lazy" decoding="async" className="min-h-44 w-[36%] shrink-0 object-cover" />}
      <div className="flex min-w-0 flex-1 flex-col gap-1 px-4 py-3.5">
        <h3 className="font-heading text-[18px] font-extrabold leading-tight [overflow-wrap:anywhere]">{combo.name}</h3>
        <span className="text-[14px] text-text-secondary">{combo.business.name}</span>
        <span className="flex items-baseline gap-2">
          <b className="font-heading text-[26px] font-black">{formatCurrency(combo.comboPrice)}</b>
          {saves && <s className="text-[15px] text-text-secondary">{formatCurrency(combo.totalPrice)}</s>}
        </span>
        {combo.endsAt && <span className="text-[14px] font-semibold text-mkt-link">Till {whenText(combo.endsAt)}</span>}
        <Link to={ROUTES.businessProfile(combo.business.slug)} className="mt-auto grid min-h-11 place-items-center rounded-[12px] bg-primary px-3 text-center font-semibold text-primary-foreground transition hover:bg-primary-hover">
          {canOrder ? (saves ? `Order, save ${saves}` : 'Order now') : saves ? `Save ${saves} at the shop` : 'See the shop'}
        </Link>
      </div>
    </article>
  )
}

function DishCard({ dish }: { dish: HeroDish }) {
  const label = dishLabel(dish)
  return (
    <article className="group relative min-w-0 overflow-hidden rounded-[20px] border border-mkt-line bg-surface transition duration-200 hover:-translate-y-[3px] hover:shadow-[0_14px_26px_-14px_var(--mkt-deep)]">
      <div className="relative aspect-[5/4] overflow-hidden bg-mkt-sand">
        {dish.imageUrl && <img src={dish.imageUrl} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover transition duration-500 group-hover:scale-105" />}
        {label && <span className="absolute left-2.5 top-2.5 rounded-[8px] bg-gold px-[9px] py-1 text-[14px] font-bold text-mkt-on-gold">{label}</span>}
      </div>
      <div className="flex flex-col gap-[3px] px-3.5 pb-3.5 pt-3">
        <h3 className="font-heading text-[17px] font-extrabold leading-tight [overflow-wrap:anywhere]">
          <Link to={ROUTES.businessProfile(dish.business.slug)} className="text-foreground after:absolute after:inset-0 after:content-['']">{dish.name}</Link>
        </h3>
        <span className="text-[14px] text-text-secondary">{dish.business.name}</span>
        <span className="flex items-baseline gap-[7px]">
          <b className="font-heading text-[22px] font-black">{formatCurrency(dish.price)}</b>
          {dish.strikePrice && <s className="text-[14px] text-text-secondary">{formatCurrency(dish.strikePrice)}</s>}
        </span>
      </div>
    </article>
  )
}

/** The shop the admin marked Featured. */
function ShopOfTheDay({ shop }: { shop: Business }) {
  const image = shop.previewImage ?? shop.coverImage
  const about = [
    [shop.category, areaText(shop)].filter(Boolean).join(', '),
    shop.perk,
    shop.spinAvailable ? 'A free spin today' : null,
  ].filter(Boolean)
  return (
    <Reveal>
      <section aria-label="Shop of the day" className="flex flex-wrap overflow-hidden rounded-[28px] bg-foreground text-white">
        {image && (
          <div className="relative min-h-[clamp(210px,25vw,320px)] min-w-0 flex-[1.2_1_320px] overflow-hidden">
            <img src={image} alt="" loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" />
          </div>
        )}
        <div className="flex min-w-0 flex-[1_1_300px] flex-col justify-center gap-2 p-[clamp(22px,3vw,36px)]">
          <span className="text-[15px] font-semibold text-gold">Shop of the day</span>
          <h2 className="font-heading text-[clamp(28px,3.6vw,40px)] font-black leading-[1.08] text-balance">{shop.name}</h2>
          <p className="text-[17px] text-white/80">{about.join('. ')}.</p>
          <Link to={ROUTES.businessProfile(shop.slug)} className="mt-3 inline-flex h-[52px] items-center self-start rounded-[14px] bg-gold px-[26px] text-[17px] font-bold text-mkt-on-gold transition hover:-translate-y-0.5">
            See the shop
          </Link>
        </div>
      </section>
    </Reveal>
  )
}
