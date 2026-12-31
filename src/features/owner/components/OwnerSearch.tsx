import { Link } from 'react-router-dom'
import { motion, useReducedMotion } from 'framer-motion'
import { ChevronRight, Search, type LucideIcon } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { useAppConfig } from '@/hooks/useAppConfig'
import { cn } from '@/utils/cn'
import { useOwnerMenu } from '../hooks/useOwnerMenu'
import { isOwnerModuleEnabled } from '../ownerNav'
import { findSettings, PAGE_WORDS, settingLink, wordsMatch } from '../ownerSearch'
import { useAccess } from '../staffAccess'

interface OwnerSearchBoxProps {
  query: string
  onQuery: (query: string) => void
  className?: string
}

export function OwnerSearchBox({ query, onQuery, className }: OwnerSearchBoxProps) {
  return (
    <div className={cn('relative', className)}>
      <Search className="pointer-events-none absolute left-4 top-1/2 size-5 -translate-y-1/2 text-text-muted" aria-hidden />
      <Input
        type="search"
        value={query}
        onChange={(e) => onQuery(e.target.value)}
        placeholder="Search: UPI, sound, logo…"
        aria-label="Search pages and settings"
        className="pl-12"
      />
    </div>
  )
}

/** Settings first (they open at the exact place), then whole pages. */
export function OwnerSearchResults({ query }: { query: string }) {
  const reduce = useReducedMotion()
  const menu = useOwnerMenu()
  const { canOpen } = useAccess()
  const { data: config } = useAppConfig()
  const settings = findSettings(query, (s) => canOpen(s.to) && isOwnerModuleEnabled(config?.ownerModules, s.module))
  const pages = [...menu.daily, ...Object.values(menu.inside).flat(), ...menu.more.flatMap((g) => g.items)].filter(
    // A page is not listed again under its own setting.
    (i) => !i.locked && !settings.some((s) => s.to === i.to) && wordsMatch(`${i.label} ${PAGE_WORDS[i.to] ?? ''}`, query),
  )

  if (settings.length === 0 && pages.length === 0)
    return <p className="py-8 text-center text-body text-text-secondary">Nothing with that name. Try a shorter word.</p>

  return (
    <motion.div initial={reduce ? false : { opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }}>
      <Card padding="none" className="px-2 py-2">
        <ul aria-label="Search results">
          {settings.map((s) => (
            <Row key={settingLink(s)} to={settingLink(s)} icon={s.icon} label={s.label} hint={s.page} />
          ))}
          {pages.map((p) => (
            <Row key={p.to} to={p.to} icon={p.icon} label={p.label} />
          ))}
        </ul>
      </Card>
    </motion.div>
  )
}

function Row({ to, icon: Icon, label, hint }: { to: string; icon: LucideIcon; label: string; hint?: string }) {
  return (
    <li>
      <Link
        to={to}
        className="flex min-h-14 items-center gap-3.5 rounded-xl px-3 text-body font-semibold text-foreground outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Icon className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block">{label}</span>
          {hint && <span className="block text-caption font-normal text-text-secondary">{hint}</span>}
        </span>
        <ChevronRight className="size-5 shrink-0 text-text-muted" aria-hidden />
      </Link>
    </li>
  )
}
