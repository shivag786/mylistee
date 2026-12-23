import { Link, useLocation } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Copy } from 'lucide-react'
import { ROUTES } from '@/constants/routes'
import { rememberPostLoginTarget } from '@/features/auth/postLoginTarget'
import { ComboTimer } from '@/features/combos/components/ComboTimer'
import type { ShopPerks } from '@/features/rewards/types'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'
import type { PublicMenuSection } from '../publicTypes'
import { sharedEnd, shopDeals, type ShopDeal } from '../shopDeals'

const TAG_COLOURS = ['text-green-300', 'text-blue-300', 'text-amber-200']

/** "Aaj ke offers": every running offer in one dark box, with a live clock on what ends. */
export function TodayDeals({ menu, perks, isAuthenticated }: { menu: PublicMenuSection[]; perks?: ShopPerks; isAuthenticated: boolean }) {
  const reduce = useReducedMotion()
  const location = useLocation()
  const deals = shopDeals(menu, perks)
  if (deals.length === 0) return null
  const end = sharedEnd(deals)

  return (
    <motion.section
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3 rounded-card bg-stone-900 p-4 text-white"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-body-lg font-extrabold">Aaj ke offers</h2>
        {end ? (
          <ComboTimer endsAt={end} />
        ) : (
          !isAuthenticated && (
            <Link
              to={ROUTES.login}
              onClick={() => rememberPostLoginTarget(location.pathname + location.search)}
              className="text-caption font-bold text-amber-200 underline underline-offset-4"
            >
              Login karo
            </Link>
          )
        )}
      </div>
      <ul className="-mx-4 flex snap-x scroll-px-4 gap-2.5 overflow-x-auto px-4 [scrollbar-width:none]">
        {deals.map((deal, i) => (
          <li key={deal.key} className={cn('flex shrink-0 snap-start sm:flex-1 sm:basis-52', deals.length === 1 ? 'w-full' : 'w-52')}>
            <DealTile deal={deal} tagClass={TAG_COLOURS[i % TAG_COLOURS.length]} showTimer={!end} />
          </li>
        ))}
      </ul>
    </motion.section>
  )
}

function DealTile({ deal, tagClass, showTimer }: { deal: ShopDeal; tagClass: string; showTimer: boolean }) {
  const shell = 'flex w-full flex-col items-start gap-1 rounded-xl border border-stone-700 bg-stone-800 p-3 text-left'
  const body = (
    <>
      <span className={cn('text-small font-bold', tagClass)}>{deal.tag}</span>
      <span className="text-body font-extrabold leading-snug">{deal.title}</span>
      <span className="text-small text-stone-300">{deal.note}</span>
      {showTimer && <ComboTimer endsAt={deal.endsAt} className="mt-1" />}
    </>
  )
  const { code } = deal
  if (!code) return <div className={shell}>{body}</div>

  function copy() {
    void navigator.clipboard?.writeText(code!).catch(() => undefined)
    toast.success(`${code} copied`, 'Cart mein coupon lagao.')
  }
  return (
    <button type="button" onClick={copy} className={cn(shell, 'border-dashed border-stone-500 outline-none focus-visible:ring-2 focus-visible:ring-white')}>
      {body}
      <span className="mt-1 inline-flex items-center gap-1.5 font-mono text-caption font-bold tracking-wider">
        {code} <Copy className="size-3.5" aria-label="Copy" />
      </span>
    </button>
  )
}
