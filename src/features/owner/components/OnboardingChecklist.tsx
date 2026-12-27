import { useState } from 'react'
import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, ChevronDown, Circle } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'
import { cn } from '@/utils/cn'
import { useShopSetup } from '../hooks/useShopSetup'
import type { OnboardingItem } from '../types'

/** Steps this panel knows about and the server's list does not. */
const EXTRA = ['gst', 'printer']

/**
 * First-login onboarding checklist that celebrates progress
 * (document/phase/07 §First Login Experience). One line until opened; hidden
 * once every step is done.
 */
export function OnboardingChecklist({ items: listed }: { items: OnboardingItem[] }) {
  const extra = (useShopSetup()?.steps ?? []).filter((s) => EXTRA.includes(s.key))
  const items: (OnboardingItem & { to?: string })[] = [
    ...listed,
    ...extra.map(({ key, hint, label, done, to }) => ({
      key,
      label: key === 'gst' ? hint : `Connect your ${label.toLowerCase()}`,
      done,
      to,
    })),
  ]
  const [open, setOpen] = useState(false)
  const reduce = useReducedMotion()
  const done = items.filter((i) => i.done).length
  const total = items.length
  const percent = total ? Math.round((done / total) * 100) : 0

  if (done === total) return null

  return (
    <Card padding="none" elevation="soft">
      <button
        type="button"
        onClick={() => setOpen(!open)}
        aria-expanded={open}
        className="w-full space-y-2 rounded-card px-5 py-4 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <span className="flex items-center gap-3">
          <span className="flex-1 font-bold text-foreground">Finish shop setup</span>
          <span className="text-caption font-semibold text-text-secondary">
            {done} of {total} done
          </span>
          <ChevronDown
            className={cn('size-5 transition-transform', open && 'rotate-180')}
            aria-hidden
          />
        </span>
        <Progress value={percent} />
      </button>

      <AnimatePresence initial={false}>
        {open && (
          <motion.ul
            initial={reduce ? false : { opacity: 0, y: -6 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="space-y-2 px-5 pb-5"
          >
            {items.map((item) => (
              <li key={item.key} className="flex items-center gap-3">
                <span
                  className={cn(
                    'grid size-6 shrink-0 place-items-center rounded-full',
                    item.done
                      ? 'bg-success text-success-foreground'
                      : 'bg-surface-muted text-text-muted',
                  )}
                >
                  {item.done ? (
                    <Check className="size-3.5" aria-hidden />
                  ) : (
                    <Circle className="size-3" aria-hidden />
                  )}
                </span>
                <span
                  className={cn(
                    'text-body',
                    item.done ? 'text-text-muted line-through' : 'text-foreground',
                  )}
                >
                  {item.to && !item.done ? (
                    <Link
                      to={item.to}
                      className="inline-flex min-h-11 items-center font-semibold text-primary"
                    >
                      {item.label}
                    </Link>
                  ) : (
                    item.label
                  )}
                </span>
              </li>
            ))}
          </motion.ul>
        )}
      </AnimatePresence>
    </Card>
  )
}
