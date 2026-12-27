import type { ReactNode } from 'react'
import { Link } from 'react-router-dom'
import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { usePlans } from '@/features/owner/hooks/useOwner'
import { cn } from '@/utils/cn'
import { useSupport } from '../useSupport'
import { SHOTS } from '../showcase'
import { Reveal, usePlayLinks, usePrerender } from '../ui'
import { AppScreen, Band, CTA, GooglePlayButton, H2, Ticks, WhatsAppIcon } from './parts'

const CUSTOMER_GETS = [
  'Order for pick up, or from your table',
  'Free spin at shops with a wheel',
  'Coins and coupons in one wallet',
  'Book a table or a custom cake',
  'Offers from the shops you follow',
  'Honest reviews before you go',
]

const PROOF: [string, string][] = [
  ['₹0', 'To start, no card needed'],
  ['0%', 'Commission on your orders'],
  ['5 min', 'To set up your shop'],
]

const BENEFITS: { title: string; sub: string; items: [string, string][] }[] = [
  {
    title: 'Sell faster',
    sub: 'A shorter queue and no missed orders',
    items: [
      ['GST billing', 'Bill in seconds, take cash, UPI or card'],
      ['Table QR ordering', 'Customers scan, order and don’t wait'],
      ['Online orders', 'Your own link, you keep the full amount'],
      ['Menu scan', 'A photo of your menu card adds every item'],
      ['Printer and kitchen slip', '58 or 80 mm, bills and KOT'],
    ],
  },
  {
    title: 'Bring them back',
    sub: 'One-time buyers turn into regulars',
    items: [
      ['Spin and win', 'A prize that ends soon brings them in'],
      ['Rewards and coins', 'A reason to choose you next time'],
      ['Offers on their phone', 'Fill a slow evening with one message'],
      ['Combos and coupons', 'A bigger bill from the same customer'],
      ['Birthdays', 'Wish them with an offer on the day'],
    ],
  },
  {
    title: 'Grow every day',
    sub: 'Know what works, do more of it',
    items: [
      ['Daily sales report', 'Sales, payments and top items each night'],
      ['Ideas from AI', 'What to discount and whom to call back'],
      ['Your customer list', 'Visits and spending, never sold to others'],
      ['Staff logins', 'See who billed what, and attendance'],
      ['Your city page', 'New people nearby find your shop here'],
    ],
  },
]

const OFFER_STORY: [string, string][] = [
  ['You write the offer', 'Followers and past buyers get it.'],
  ['Their phone buzzes', 'It comes in your shop’s name.'],
  ['Your page opens', 'Only your menu, no other shops.'],
  ['The order rings', 'Table, pick up or online.'],
]

const COMPARE: [string, string, string, string][] = [
  ['Works on your phone', 'Yes', 'Extra device', 'No'],
  ['GST bills', 'Yes', 'Yes', 'No'],
  ['Table QR and online orders', 'Yes', 'No', 'Yes'],
  ['Commission on your orders', 'None', 'None', '20–30%'],
  ['Brings customers back', 'Yes', 'No', 'Paid ads'],
  ['Cost to start', 'Free', '₹8,000 or more', 'Joining fees'],
]

const STEPS: [string, string][] = [
  ['Register', 'Mobile number, shop name and place.'],
  ['Add your menu', 'Scan the menu card, or type it in.'],
  ['Put up your QR', 'Print it and share your link.'],
  ['Bill and sell', 'Orders ring, bills print.'],
]

const Register = ({ children, className }: { children: ReactNode; className: string }) => (
  <Link to={ROUTES.ownerSignup} className={cn(CTA, className)}>{children}</Link>
)

/** The customer app, with its Play Store button and a real screen. */
export function CustomerApp() {
  const play = usePlayLinks()
  return (
    <Reveal>
      <section aria-label="Listee app" className="flex flex-wrap items-end gap-x-14 gap-y-7 overflow-hidden rounded-[28px] bg-mkt-deep px-[clamp(20px,4vw,52px)] pt-[clamp(26px,4vw,48px)] text-white">
        <div className="min-w-0 flex-[1.3_1_320px] pb-[clamp(26px,4vw,48px)] max-[400px]:basis-full">
          <h2 className={H2}>Order, spin and save from your phone</h2>
          <Ticks items={CUSTOMER_GETS} tick="text-gold" className="mb-6 mt-[18px] grid grid-cols-[repeat(auto-fit,minmax(min(100%,230px),1fr))] gap-x-5 gap-y-[11px] text-[17px]" />
          <GooglePlayButton href={play.customer} app="Listee" />
        </div>
        <div className="flex h-[clamp(250px,30vw,350px)] min-w-0 flex-[1_1_240px] justify-center overflow-hidden">
          <AppScreen src={SHOTS.shop} alt="A shop page in the Listee app" className="w-[min(100%,270px)]" />
        </div>
      </section>
    </Reveal>
  )
}

/** Drifts gently up and down; still while pre-rendering. */
function Float({ children, className, delay = 0 }: { children: ReactNode; className: string; delay?: number }) {
  const pre = usePrerender()
  if (pre) return <div className={className}>{children}</div>
  return (
    <motion.div className={className} animate={{ y: [0, -9, 0] }} transition={{ duration: 5, delay, repeat: Infinity, ease: 'easeInOut' }}>
      {children}
    </motion.div>
  )
}

const NOTE = 'absolute max-w-[210px] rounded-[16px] px-[15px] py-3 text-[14px] shadow-[0_14px_30px_-14px_var(--mkt-deep)]'

export function OwnerHero() {
  const play = usePlayLinks()
  const { wa } = useSupport()
  return (
    <Band id="own" label="For shop owners" className="bg-mkt-pale">
      <div className="flex flex-wrap items-center gap-x-14 gap-y-9">
        <Reveal className="min-w-0 flex-[1.4_1_400px] max-[460px]:basis-full">
          <p className="mb-2.5 text-[16px] font-semibold text-mkt-link">For restaurants, bakeries, cafés, kirana and every local shop</p>
          <h2 className="font-heading text-[clamp(42px,6vw,72px)] font-extrabold leading-none tracking-[-0.025em]">
            Your whole shop.
            <br />
            <span className="text-mkt-link">One app.</span>
          </h2>
          <p className="mb-6 mt-[18px] max-w-[50ch] text-[18px] text-foreground/80">
            Bill with GST, take table and online orders without commission, and send offers straight to your customers’ phones so they come back.
          </p>
          <div className="flex flex-wrap gap-3">
            <Register className="bg-primary text-primary-foreground">Register your shop free</Register>
            {wa && (
              <a href={wa} target="_blank" rel="noopener" className={cn(CTA, 'bg-whatsapp text-whatsapp-foreground')}>
                <WhatsAppIcon className="size-[22px]" /> Ask on WhatsApp
              </a>
            )}
          </div>
          <GooglePlayButton href={play.vendor} app="Listee Business" className="mt-3.5" />
          <dl className="mt-8 grid grid-cols-3 gap-3.5">
            {PROOF.map(([n, t]) => (
              <div key={n} className="flex flex-col">
                <dt className="order-2 text-[15px] text-foreground/80">{t}</dt>
                <dd className="font-heading text-[clamp(30px,3.6vw,44px)] font-black leading-none">{n}</dd>
              </div>
            ))}
          </dl>
        </Reveal>
        <div className="relative flex min-w-0 flex-[1_1_290px] justify-center pb-6 pt-2.5">
          <AppScreen src={SHOTS.menu} alt="Your menu on your own shop page" className="w-[min(76%,290px)]" />
          <Float className={cn(NOTE, 'left-0 top-[74px] bg-surface')}>
            <b className="block text-[15px]">New order, ₹350</b>
            <span className="text-text-secondary">Rings on your phone</span>
          </Float>
          <Float delay={1.2} className={cn(NOTE, 'bottom-16 right-0 bg-primary text-primary-foreground')}>
            <b className="block text-[15px]">₹50 off won on the wheel</b>
            <span className="text-mkt-on-deep">They come back to use it</span>
          </Float>
        </div>
      </div>
    </Band>
  )
}

export function OwnerBenefits() {
  return (
    <Band id="features">
      <h2 className={H2}>What your shop gets</h2>
      <p className="mb-[26px] mt-2.5 max-w-[56ch] text-[18px] text-text-secondary">No extra machine and no commission. It works on the phone you already have.</p>
      <div className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,310px),1fr))] gap-4">
        {BENEFITS.map((b, i) => (
          <Reveal key={b.title} delay={i * 0.08} className="rounded-[26px] border border-mkt-line bg-surface px-6 py-[26px]">
            <h3 className="font-heading text-[30px] font-black leading-[1.1] text-mkt-link">{b.title}</h3>
            <p className="mb-[18px] mt-1.5 text-[16px] text-text-secondary">{b.sub}</p>
            <ul className="flex flex-col gap-3.5">
              {b.items.map(([t, s]) => (
                <li key={t} className="flex gap-[11px]">
                  <Check className="mt-0.5 size-[21px] shrink-0 text-primary" strokeWidth={2.6} aria-hidden />
                  <span>
                    <b className="font-semibold">{t}</b>
                    <span className="block text-[15px] text-text-secondary">{s}</span>
                  </span>
                </li>
              ))}
            </ul>
          </Reveal>
        ))}
      </div>
    </Band>
  )
}

export function OfferStory() {
  return (
    <Band className="bg-mkt-deep text-white">
      <div className="flex flex-wrap items-center gap-x-[60px] gap-y-8">
        <div className="min-w-0 flex-[1.5_1_380px] max-[430px]:basis-full">
          <h2 className={H2}>Send an offer. One tap brings them to your shop.</h2>
          <ol className="my-7 grid grid-cols-2 gap-x-5 gap-y-6">
            {OFFER_STORY.map(([t, s], i) => (
              <li key={t} className="min-w-0">
                <Reveal delay={i * 0.08}>
                  <span className="grid size-10 place-items-center rounded-full bg-gold font-heading text-[19px] font-black text-mkt-on-gold">{i + 1}</span>
                  <b className="mt-3 block font-heading text-[20px] font-extrabold leading-tight">{t}</b>
                  <span className="mt-1 block text-[16px] text-mkt-on-deep">{s}</span>
                </Reveal>
              </li>
            ))}
          </ol>
          <Register className="bg-gold text-mkt-on-gold">Register your shop free</Register>
        </div>
        <div className="min-w-0 flex-[1_1_290px] rounded-[34px] bg-mkt-deeper px-[18px] pb-[38px] pt-[34px]">
          <p className="text-center font-heading text-[64px] font-bold leading-none">7:42</p>
          <p className="mb-6 mt-1.5 text-center text-mkt-on-deep">Saturday evening</p>
          <Reveal delay={0.25} className="flex items-center gap-[13px] rounded-[20px] bg-surface p-3.5 text-foreground">
            <img src="/marketing/pastry.webp" alt="" width={116} height={116} loading="lazy" decoding="async" className="size-[58px] shrink-0 rounded-[14px] object-cover" />
            <span className="min-w-0 text-[15px]">
              <b className="block">The Perfect Cafe & bakery</b>
              Fresh pastries 22% off till 9 PM
            </span>
          </Reveal>
        </div>
      </div>
    </Band>
  )
}

const CELL = 'border-b border-mkt-line px-1.5 py-[13px] align-top'

/** Listee beside the other ways to run a counter, and the free plan as it is today. */
export function WhyAndPlan() {
  const { data: plans } = usePlans()
  const free = plans?.find((p) => p.price === 0 && p.isActive !== false)
  const products = free?.limits.maxProducts
  const reach = free?.limits.pushReachPerMonth ?? free?.limits.maxPushPerMonth
  const gives = [
    products ? `Up to ${products} products` : 'Your products and menu',
    'GST billing and orders',
    'Spin, rewards and combos',
    reach ? `${reach} customer messages a month` : 'Offers to your customers',
    'No card needed',
  ]
  return (
    <Band id="pricing">
      <div className="flex flex-wrap gap-x-[60px] gap-y-8">
        <div className="min-w-0 flex-[1.6_1_400px] max-[460px]:basis-full">
          <h2 className={H2}>Why shops choose Listee</h2>
          <table className="mt-5 w-full table-fixed border-collapse text-left text-[clamp(14px,1.3vw,16px)] leading-[1.35]">
            <thead>
              <tr>
                <th scope="col" className={cn(CELL, 'w-[32%]')}><span className="sr-only">What</span></th>
                <th scope="col" className={cn(CELL, 'rounded-t-[12px] bg-mkt-deep text-white')}>Listee</th>
                <th scope="col" className={CELL}>Billing machine</th>
                <th scope="col" className={CELL}>Delivery apps</th>
              </tr>
            </thead>
            <tbody>
              {COMPARE.map(([row, listee, machine, apps]) => (
                <tr key={row}>
                  <th scope="row" className={cn(CELL, 'font-medium')}>{row}</th>
                  <td className={cn(CELL, 'bg-mkt-tint font-bold text-mkt-tint-ink')}>{listee}</td>
                  <td className={CELL}>{machine}</td>
                  <td className={CELL}>{apps}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <Reveal className="min-w-0 flex-[1_1_300px] self-center rounded-[28px] bg-gold px-[26px] py-[30px] text-mkt-on-gold">
          <p className="text-[17px] font-semibold">{free?.name ?? 'Free'} plan</p>
          <b className="block font-heading text-[74px] font-black leading-none">₹0</b>
          <Ticks items={gives} className="mb-[22px] mt-4 flex flex-col gap-[9px] text-[17px]" />
          <Register className="w-full bg-foreground text-white">Start free today</Register>
        </Reveal>
      </div>
    </Band>
  )
}

export function StartSteps() {
  return (
    <Band id="how-it-works" className="pt-0">
      <h2 className={H2}>Start in 4 steps</h2>
      <ol className="mt-6 grid grid-cols-2 gap-x-[18px] gap-y-6 lg:grid-cols-4">
        {STEPS.map(([t, s], i) => (
          <li key={t} className="min-w-0 border-t-4 border-primary pt-3.5">
            <b className="font-heading text-[22px] font-black leading-[1.15]">{i + 1}. {t}</b>
            <span className="mt-[5px] block text-[16px] text-text-secondary">{s}</span>
          </li>
        ))}
      </ol>
    </Band>
  )
}
