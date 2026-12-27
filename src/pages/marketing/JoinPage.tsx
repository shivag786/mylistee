import { useDeferredValue, useState } from 'react'
import { MarketingShell } from '@/features/marketing/MarketingShell'
import { MKT } from '@/features/marketing/site'
import { usePageSeo, type PageMeta } from '@/features/marketing/seo'
import { faqJsonLd } from '@/features/marketing/ui'
import { cityArt } from '@/features/marketing/home/cityArt'
import { CityOffers } from '@/features/marketing/home/CityOffers'
import { CityPicker, CityTile } from '@/features/marketing/home/CityPicker'
import { ContactSection, HOME_FAQS, InviteShop } from '@/features/marketing/home/ContactSections'
import { HomeHeader, HomeHero } from '@/features/marketing/home/HomeHero'
import { useCityShops, useCravings } from '@/features/marketing/home/homeData'
import { CustomerApp, OfferStory, OwnerBenefits, OwnerHero, StartSteps, WhyAndPlan } from '@/features/marketing/home/OwnerSections'
import { H2_SMALL, Wrap } from '@/features/marketing/home/parts'
import { SitePages } from '@/features/marketing/home/SitePages'
import { ShopExplorer } from '@/features/marketing/home/ShopExplorer'
import { useHomeCity } from '@/features/marketing/home/useHomeCity'

export const joinMeta: PageMeta = {
  title: 'Listee — local shops near you, and the free billing & orders app for shops',
  description:
    'Find local shops in your city: who is open, how far, and today’s coupons and combos at the shop’s own price. For shop owners: GST billing, table QR and online orders without commission, spin & win and offers. Free to start.',
  path: MKT.home,
  jsonLd: [faqJsonLd(HOME_FAQS)],
}

/** A city with this many shops or fewer skips cravings, coupons and combos. */
const SMALL_CITY = 3

/** listee.org for signed-out visitors: the city's shops first, then what Listee does for a shop. */
export function JoinPage() {
  usePageSeo(joinMeta)
  const home = useHomeCity()
  const { city } = home
  const [picking, setPicking] = useState(false)
  const [search, setSearch] = useState('')
  const term = useDeferredValue(search.trim())
  const everyone = useCityShops(city, '', home.coords)
  const found = useCityShops(city, term, home.coords)
  const all = everyone.data?.shops ?? []
  const full = all.length > SMALL_CITY
  const { data: cravings } = useCravings(city, full)

  function searchFor(word: string) {
    setSearch(word)
    document.getElementById('shops')?.scrollIntoView({ behavior: 'smooth' })
  }

  function pickCity(name: string) {
    home.pick(name)
    setSearch('')
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }

  const areas = city ? cityArt(city).areas.filter((a) => all.some((s) => s.area?.toLowerCase().includes(a.toLowerCase()))) : []

  return (
    <MarketingShell
      header={<HomeHeader city={city} onCity={() => setPicking(true)} />}
      footerLead={
        full && city ? (
          <>
            <FooterSearches title={`Popular in ${city}`} items={(cravings ?? []).slice(0, 5).map((c) => [`${c.name} in ${city}`, c.word])} onSearch={searchFor} />
            <FooterSearches title={`Areas in ${city}`} items={areas.map((a) => [`Food in ${a}`, a])} onSearch={searchFor} />
          </>
        ) : null
      }
    >
      <HomeHero city={city} search={search} onSearch={setSearch} near={home.near} locating={home.locating} onNear={home.toggleNear} />

      <div className="relative -mt-11 px-[18px] pb-[clamp(44px,5vw,64px)]">
        <Wrap className="flex flex-col gap-[clamp(44px,5vw,60px)]">
          {city && !everyone.isPending && !everyone.isError && all.length === 0 && <InviteShop key={city} city={city} />}
          {city && (everyone.isPending || everyone.isError || all.length > 0) && (
            <ShopExplorer
              key={city}
              city={city}
              shops={found.data?.shops ?? []}
              total={all.length}
              hasMore={!term && !!everyone.data?.hasMore}
              search={term}
              onClearSearch={() => setSearch('')}
              near={home.near}
              loading={found.isPending}
              failed={found.isError}
              onRetry={() => void found.refetch()}
            />
          )}
          {city && full && <CityOffers city={city} shops={all} onSearch={searchFor} />}
          <CustomerApp />
        </Wrap>
      </div>

      <OwnerHero />
      <OwnerBenefits />
      <OfferStory />
      <WhyAndPlan />
      <StartSteps />
      <SitePages />
      <ContactSection />

      <section aria-label="Cities" className="px-[18px] pb-14 pt-[clamp(40px,5vw,60px)]">
        <Wrap>
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
            <h2 className={H2_SMALL}>Listee in your city</h2>
            <button type="button" onClick={() => setPicking(true)} className="h-11 text-[16px] font-semibold text-mkt-link underline underline-offset-2">See all cities</button>
          </div>
          <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-6">
            {home.cities.slice(0, 6).map((c) => (
              <CityTile key={c.name} city={c} active={c.name === city} onPick={pickCity} />
            ))}
          </div>
        </Wrap>
      </section>

      <CityPicker open={picking} onOpenChange={setPicking} city={city} cities={home.cities} onPick={pickCity} onUseLocation={() => !home.near && home.toggleNear()} />
    </MarketingShell>
  )
}

/** Footer links that search on this page. */
function FooterSearches({ title, items, onSearch }: { title: string; items: [string, string][]; onSearch: (word: string) => void }) {
  if (items.length === 0) return null
  return (
    <nav aria-label={title} className="flex flex-col items-start">
      <b>{title}</b>
      {items.map(([label, word]) => (
        <button key={word} type="button" onClick={() => onSearch(word)} className="py-[7px] text-left text-mkt-link underline underline-offset-2">{label}</button>
      ))}
    </nav>
  )
}
