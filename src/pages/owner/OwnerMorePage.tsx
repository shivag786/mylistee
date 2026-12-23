import { useState } from 'react'
import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { Lock, Search, Star } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { bottomTabs } from '@/features/owner/dailyMenu'
import { useOwnerMenu } from '@/features/owner/hooks/useOwnerMenu'
import { usePlanAccess } from '@/features/owner/hooks/usePlanAccess'
import { toggleMenuStar } from '@/features/owner/menuStars'
import type { ArrangedNavGroup, ArrangedNavItem } from '@/features/owner/ownerMenuLayout'
import { usePageTitle } from '@/hooks/usePageTitle'
import { cn } from '@/utils/cn'
import { toast } from '@/utils/toast'

/** Every page outside the daily menu, under the admin's headings, with a search. */
export function OwnerMorePage() {
  usePageTitle('More')
  const menu = useOwnerMenu()
  const reduce = useReducedMotion()
  const [query, setQuery] = useState('')
  const q = query.trim().toLowerCase()

  // On a phone the daily pages without a tab, and the starred ones, come first.
  const tabs = new Set(bottomTabs(menu).map((t) => t.to))
  const daily = menu.daily.filter((i) => !tabs.has(i.to))
  const everyDay: ArrangedNavGroup = { id: 'every-day', title: 'Every day', items: [...daily, ...menu.starred] }
  const fixed = new Set(daily.map((i) => i.to))
  const starred = new Set(menu.starred.map((i) => i.to))

  const groups = (q ? [{ ...everyDay, items: daily }, ...menu.more] : [everyDay, ...menu.more])
    .map((g) => ({ ...g, items: g.items.filter((i) => i.label.toLowerCase().includes(q)) }))
    .filter((g) => g.items.length > 0)

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-title font-bold text-foreground">More</h1>
          <p className="text-caption text-text-secondary">Tap the star to keep a page in your daily menu.</p>
        </div>
        <div className="relative w-full sm:w-80">
          <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden />
          <Input type="search" value={query} onChange={(e) => setQuery(e.target.value)} placeholder="Find a page" aria-label="Find a page" className="pl-12" />
        </div>
      </div>

      {groups.length === 0 && (
        <p className="py-8 text-center text-body text-text-secondary">No page with that name. Try a shorter word.</p>
      )}

      <motion.div
        initial={reduce ? false : { opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="gap-x-4 sm:columns-2 xl:columns-3"
      >
        {groups.map((g) => (
          <Card
            key={g.id}
            padding="none"
            // The sidebar already shows these on a computer; a search looks everywhere.
            className={cn('mb-4 break-inside-avoid px-2 pb-2 pt-4', g.id === 'every-day' && !q && 'lg:hidden')}
          >
            <h2 className="px-3 pb-1 text-caption font-bold text-text-secondary">{g.title}</h2>
            <ul>
              {g.items.map((item) => (
                <MoreRow key={item.to} item={item} fixed={fixed.has(item.to)} starred={starred.has(item.to)} />
              ))}
            </ul>
          </Card>
        ))}
      </motion.div>
    </div>
  )
}

function MoreRow({ item, fixed, starred }: { item: ArrangedNavItem; fixed: boolean; starred: boolean }) {
  const { isLocked } = usePlanAccess()
  const { to, label, icon: Icon, module, locked } = item
  const row = 'flex min-h-12 min-w-0 flex-1 items-center gap-3.5 rounded-xl px-3 text-left text-body font-semibold outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary'

  if (locked) {
    return (
      <li>
        <button type="button" onClick={() => toast.info(`${label} is locked by Listee for now.`)} className={cn(row, 'w-full text-text-muted')}>
          <Icon className="size-5 shrink-0" aria-hidden />
          <span className="flex-1">{label}</span>
          <Lock className="size-4 shrink-0" aria-label="Locked" />
        </button>
      </li>
    )
  }

  return (
    <li className="flex items-center">
      <Link to={to} className={cn(row, 'text-foreground')}>
        <Icon className="size-5 shrink-0" aria-hidden />
        <span className="flex-1">{label}</span>
        {isLocked(module) && module !== 'whatsapp' && <Lock className="size-4 shrink-0 text-text-muted" aria-label="Not in your plan" />}
      </Link>
      {!fixed && (
        <button
          type="button"
          onClick={() => toggleMenuStar(to)}
          aria-pressed={starred}
          aria-label={starred ? `Remove ${label} from the daily menu` : `Keep ${label} in the daily menu`}
          className={cn('grid size-11 shrink-0 place-items-center rounded-xl outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary', starred ? 'text-gold' : 'text-text-muted')}
        >
          <motion.span whileTap={{ scale: 0.8 }}>
            <Star className={cn('size-5', starred && 'fill-current')} aria-hidden />
          </motion.span>
        </button>
      )}
    </li>
  )
}
