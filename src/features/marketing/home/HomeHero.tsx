import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { ChevronDown, Loader2, MapPin, Navigation } from 'lucide-react'
import { Logo } from '@/components/icons/Logo'
import { ROUTES } from '@/constants/routes'
import { cn } from '@/utils/cn'
import { CityArtwork } from './CityPicker'
import { Wrap } from './parts'

const NAV = 'px-1 py-3 text-[15px] font-medium text-mkt-on-deep transition hover:text-white'

/** The yellow strip and the header of the home page. */
export function HomeHeader({ city, onCity }: { city: string | null; onCity: () => void }) {
  return (
    <>
      <a href="#own" className="block bg-gold px-4 py-[11px] text-center text-[15px] font-semibold text-mkt-on-gold">
        Own a shop? Start free, 0% commission. <span className="whitespace-nowrap underline underline-offset-2">See what you get</span>
      </a>
      <header className="bg-mkt-deep px-[18px] text-white">
        <Wrap className="flex items-center gap-2.5 whitespace-nowrap py-3.5 sm:gap-4">
          <Link to={ROUTES.home} aria-label="Listee home" className="shrink-0">
            <Logo size={34} showWordmark className="[&>span]:font-heading [&>span]:text-[24px] [&>span]:font-black [&>span]:leading-none [&>span]:text-white max-[430px]:gap-1.5 max-[430px]:[&>span]:text-[20px] max-[430px]:[&>svg]:size-7 max-[430px]:[&>img]:size-7 max-[345px]:[&>span]:hidden" />
          </Link>
          <button
            type="button"
            onClick={onCity}
            aria-label={city ? `Change city, now ${city}` : 'Choose your city'}
            className="inline-flex h-[46px] min-w-0 items-center gap-2 rounded-[14px] border border-mkt-deep-line bg-mkt-deeper px-2.5 text-[16px] font-semibold sm:px-3.5"
          >
            <MapPin className="size-[18px] shrink-0 text-gold" strokeWidth={2.2} aria-hidden />
            <span className="truncate">{city ?? 'Your city'}</span>
            <ChevronDown className="size-3.5 shrink-0" strokeWidth={2.5} aria-hidden />
          </button>
          <span className="flex-1" />
          <nav aria-label="Main" className="hidden items-center gap-4 md:flex">
            <a href="#offers" className={cn(NAV, 'hidden lg:block')}>Offers</a>
            <a href="#own" className={cn(NAV, 'hidden lg:block')}>For shop owners</a>
            <a href="#contact" className={NAV}>Contact</a>
            <Link to={ROUTES.ownerLogin} className={cn(NAV, 'hidden lg:block')}>Shop login</Link>
          </nav>
          <Link to={ROUTES.login} className="inline-flex h-[46px] shrink-0 items-center rounded-[14px] bg-gold px-3.5 sm:px-[18px] text-[16px] font-bold text-mkt-on-gold transition hover:brightness-105">
            Sign in
          </Link>
        </Wrap>
      </header>
    </>
  )
}

interface HeroProps {
  city: string | null
  search: string
  onSearch: (value: string) => void
  near: boolean
  locating: boolean
  onNear: () => void
}

/** The headline, the search and the city's landmark. */
export function HomeHero({ city, search, onSearch, near, locating, onNear }: HeroProps) {
  return (
    <section className="bg-mkt-deep px-[18px] pb-[clamp(78px,7.5vw,96px)] pt-[22px] text-white">
      <Wrap className="flex flex-wrap items-center gap-x-12 gap-y-5">
        <div className="min-w-0 flex-[1.5_1_400px] max-[460px]:basis-full">
          <h1 className="font-heading text-[clamp(35px,5.2vw,58px)] font-black leading-[1.05] tracking-[-0.02em] text-balance">Eat local{city ? ` in ${city}` : ''}, pay the shop’s own price</h1>
          <p className="mb-5 mt-3 max-w-[46ch] text-[17px] text-mkt-on-deep">See who is open, how far they are and what they are giving today.</p>
          <form
            role="search"
            onSubmit={(e) => {
              e.preventDefault()
              document.getElementById('shops')?.scrollIntoView({ behavior: 'smooth' })
            }}
            className="flex max-w-[580px] rounded-[18px] bg-surface p-1.5"
          >
            <input
              value={search}
              onChange={(e) => onSearch(e.target.value)}
              type="search"
              enterKeyHint="search"
              aria-label="Search dishes and shops"
              placeholder="Momos, cake, a shop…"
              className="min-w-0 flex-1 rounded-[12px] bg-transparent px-3.5 text-[17px] text-foreground outline-none placeholder:text-text-secondary focus-visible:ring-2 focus-visible:ring-primary"
            />
            <button
              type="button"
              onClick={onNear}
              aria-pressed={near}
              disabled={locating}
              className="inline-flex h-[50px] shrink-0 items-center gap-[7px] rounded-[13px] bg-gold px-[17px] text-[16px] font-bold text-mkt-on-gold"
            >
              {locating ? <Loader2 className="size-[17px] animate-spin" aria-hidden /> : <Navigation className={cn('size-[17px]', near && 'fill-current')} strokeWidth={2.2} aria-hidden />}
              Near me
            </button>
          </form>
        </div>
        <div className="h-[clamp(120px,25vw,300px)] min-w-0 flex-[1_1_240px]">
          {city && (
            <motion.div key={city} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }} className="size-full">
              <CityArtwork city={city} title className="block size-full stroke-[0.7] text-gold" />
            </motion.div>
          )}
        </div>
      </Wrap>
    </section>
  )
}
