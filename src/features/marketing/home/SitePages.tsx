import { Link } from 'react-router-dom'
import { ArrowRight, BookOpen, MapPin, Store, type LucideIcon } from 'lucide-react'
import { BUSINESS_TYPES } from '../businessTypes'
import { CITIES } from '../cities'
import { GUIDES } from '../guides'
import { MKT } from '../site'
import { Reveal } from '../ui'
import { Band, H2 } from './parts'

const SHOWN = 5

interface Group {
  icon: LucideIcon
  title: string
  sub: string
  all: [string, string]
  links: [string, string][]
}

const GROUPS: Group[] = [
  {
    icon: Store,
    title: 'Billing software',
    sub: 'Made for your kind of shop',
    all: [`All ${BUSINESS_TYPES.length} kinds of shop`, MKT.types],
    links: BUSINESS_TYPES.slice(0, SHOWN).map((t) => [t.short, MKT.type(t.slug)]),
  },
  {
    icon: MapPin,
    title: 'Your city',
    sub: 'How shops near you use Listee',
    all: ['All cities and towns', MKT.cities],
    links: CITIES.slice(0, SHOWN).map((c) => [`POS software in ${c.name}`, MKT.city(c.slug)]),
  },
  {
    icon: BookOpen,
    title: 'Guides',
    sub: 'Each step, with screens',
    all: [`All ${GUIDES.length} guides`, MKT.guides],
    links: GUIDES.slice(0, SHOWN).map((g) => [g.title, MKT.guide(g.slug)]),
  },
]

/** The way from the home page to the pages for shop owners. */
export function SitePages() {
  return (
    <Band id="for-your-shop" className="bg-mkt-pale">
      <h2 className={H2}>Listee for your shop</h2>
      <div className="mt-6 grid gap-4 md:grid-cols-3">
        {GROUPS.map(({ icon: Icon, title, sub, all, links }, i) => (
          <Reveal key={title} delay={i * 0.08} className="flex min-w-0 flex-col rounded-[26px] border border-mkt-line bg-surface px-6 py-[26px]">
            <span className="grid size-12 place-items-center rounded-[14px] bg-gold text-mkt-on-gold">
              <Icon className="size-6" aria-hidden />
            </span>
            <h3 className="mt-4 font-heading text-[26px] font-black leading-[1.1]">{title}</h3>
            <p className="mt-1.5 text-[16px] text-text-secondary">{sub}</p>
            <ul className="my-3">
              {links.map(([label, to]) => (
                <li key={to}>
                  <Link to={to} className="block py-2.5 text-[16px] text-mkt-link underline underline-offset-2">{label}</Link>
                </li>
              ))}
            </ul>
            <Link to={all[1]} className="group mt-auto inline-flex min-h-11 items-center gap-2 text-[16px] font-bold text-mkt-link">
              {all[0]} <ArrowRight className="size-[18px] transition group-hover:translate-x-1" aria-hidden />
            </Link>
          </Reveal>
        ))}
      </div>
    </Band>
  )
}
