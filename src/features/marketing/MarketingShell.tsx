import { useEffect, type ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { Menu } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { Logo } from '@/components/icons/Logo'
import { showApp } from '@/utils/prerendered'
import { BUSINESS_TYPES } from './businessTypes'
import { CITIES } from './cities'
import { GUIDES } from './guides'
import { WhatsAppIcon } from './home/parts'
import { prettyPhone } from './home/text'
import { MKT } from './site'
import { usePlayLinks } from './ui'
import { useSupport } from './useSupport'

const NAV: [string, string][] = [
  ['Features', `${MKT.join}#features`],
  ['How it works', `${MKT.join}#how-it-works`],
  ['Pricing', `${MKT.join}#pricing`],
  ['Guides', MKT.guides],
  ['Contact', MKT.contact],
]

/** Header, footer link hub and a floating WhatsApp button around every marketing page. */
export function MarketingShell({ children, header, footerLead }: { children: ReactNode; /** In place of the usual header (the home page has its own). */ header?: ReactNode; /** First columns of the footer. */ footerLead?: ReactNode }) {
  const play = usePlayLinks()
  const support = useSupport()

  // The live page is up: drop the pre-rendered copy shown while it loaded (see main.tsx).
  useEffect(() => {
    showApp()
  }, [])

  return (
    <div className="flex min-h-dvh flex-col overflow-x-clip bg-background text-foreground">
      {header ?? <ShellHeader />}

      <main id="main-content" className="flex-1">{children}</main>

      <footer className="bg-mkt-sand px-[18px] pb-11 pt-[34px] text-[15px]">
        <div className="mx-auto grid max-w-[1160px] grid-cols-[repeat(auto-fit,minmax(210px,1fr))] gap-6">
          {footerLead}
          <nav aria-label="For shops" className="flex flex-col items-start">
            <b>For shops</b>
            <Link to={ROUTES.ownerSignup} className={LINK}>Register your shop</Link>
            <Link to={ROUTES.ownerLogin} className={LINK}>Shop login</Link>
            <Link to={`${MKT.join}#pricing`} className={LINK}>Pricing</Link>
            <Link to={MKT.types} className={LINK}>Billing software by shop</Link>
            <Link to={MKT.cities} className={LINK}>POS software by city</Link>
            <Link to={MKT.guides} className={LINK}>Guides</Link>
            <a href={play.vendor} target="_blank" rel="noopener" className={LINK}>Listee Business on Google Play</a>
          </nav>
          <nav aria-label="Listee" className="flex flex-col items-start">
            <b>Listee</b>
            <Link to={ROUTES.explore} className={LINK}>Explore shops</Link>
            <a href={play.customer} target="_blank" rel="noopener" className={LINK}>Listee app on Google Play</a>
            {support.wa && <a href={support.wa} target="_blank" rel="noopener" className={LINK}>WhatsApp {prettyPhone(support.whatsapp)}</a>}
            <a href={`mailto:${support.email}`} className={LINK}>{support.email}</a>
            <Link to={MKT.contact} className={LINK}>Contact us</Link>
            <span className="py-[7px]">
              <Link to={ROUTES.privacy} className="text-mkt-link underline underline-offset-2">Privacy</Link> and <Link to={ROUTES.terms} className="text-mkt-link underline underline-offset-2">terms</Link>
            </span>
          </nav>
        </div>
        {/* The rest of the site, folded away: search engines read it, people open what they need. */}
        <div className="mx-auto mt-7 max-w-[1160px] border-t border-foreground/15 pt-3">
          <MoreLinks title="Guides for shop owners" links={GUIDES.map((g) => [g.title, MKT.guide(g.slug)])} />
          <MoreLinks title="Billing software for your kind of shop" links={BUSINESS_TYPES.map((t) => [`${t.short} billing software`, MKT.type(t.slug)])} />
          <MoreLinks title="POS and billing software near you" links={CITIES.map((c) => [`POS software in ${c.name}`, MKT.city(c.slug)])} />
          <p className="pt-4 text-[14px] text-foreground/70">© {new Date().getFullYear()} Listee. Made in India for local shops.</p>
        </div>
      </footer>

      {/* Talk to us — always one tap away. */}
      {support.wa && (
        <a
          href={support.wa}
          target="_blank"
          rel="noopener"
          aria-label="Ask us on WhatsApp"
          className="fixed bottom-4 right-4 z-40 grid size-[60px] place-items-center rounded-full bg-whatsapp text-white shadow-[0_8px_20px_-6px_rgb(8_30_28/0.6)] transition hover:-translate-y-0.5"
        >
          <WhatsAppIcon className="size-[34px]" />
        </a>
      )}
    </div>
  )
}

const LINK = 'py-[7px] text-mkt-link underline underline-offset-2'

function ShellHeader() {
  return (
    <header className="sticky top-0 z-40 bg-mkt-deep px-[18px] text-white">
      <div className="mx-auto flex h-[74px] max-w-[1160px] items-center justify-between gap-3">
        <Link to={ROUTES.home} aria-label="Listee home" className="shrink-0">
          <Logo size={34} showWordmark className="[&>span]:font-heading [&>span]:text-[24px] [&>span]:font-black [&>span]:leading-none [&>span]:text-white" />
        </Link>
        <nav aria-label="Main" className="hidden items-center gap-1 lg:flex">
          {NAV.map(([label, to]) => (
            <Link key={label} to={to} className="px-3.5 py-3 text-[15px] font-medium text-mkt-on-deep transition hover:text-white">{label}</Link>
          ))}
        </nav>
        <div className="flex items-center gap-2 whitespace-nowrap">
          <Link to={ROUTES.ownerLogin} className="hidden px-3.5 py-3 text-[15px] font-medium text-mkt-on-deep hover:text-white sm:inline-flex">Shop login</Link>
          <Link to={ROUTES.ownerSignup} className="inline-flex h-[46px] items-center rounded-[14px] bg-gold px-[18px] text-[16px] font-bold text-mkt-on-gold transition hover:brightness-105">Register free</Link>
          <details className="relative lg:hidden">
            <summary className="grid size-[46px] cursor-pointer list-none place-items-center rounded-[14px] border border-mkt-deep-line [&::-webkit-details-marker]:hidden" aria-label="Menu">
              <Menu className="size-5" aria-hidden />
            </summary>
            <div className="absolute right-0 top-14 w-56 rounded-2xl border border-border bg-surface p-2 text-foreground shadow-xl">
              {NAV.map(([label, to]) => (
                <Link key={label} to={to} className="block rounded-xl px-3 py-2.5 font-semibold hover:bg-surface-muted">{label}</Link>
              ))}
              <Link to={ROUTES.ownerLogin} className="block rounded-xl px-3 py-2.5 font-semibold hover:bg-surface-muted">Shop login</Link>
            </div>
          </details>
        </div>
      </div>
    </header>
  )
}

function MoreLinks({ title, links }: { title: string; links: [string, string][] }) {
  return (
    <details>
      <summary className="cursor-pointer py-2.5 font-semibold">{title}</summary>
      <ul className="flex flex-wrap gap-x-5 pb-3">
        {links.map(([label, to]) => (
          <li key={to}><Link to={to} className="block py-1.5 text-mkt-link underline underline-offset-2">{label}</Link></li>
        ))}
      </ul>
    </details>
  )
}
