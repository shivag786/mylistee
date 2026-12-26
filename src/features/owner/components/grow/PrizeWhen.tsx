import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Clock } from 'lucide-react'
import { limitsLabel, type PrizeLimits } from '@/features/owner/prizeTime'
import { cn } from '@/utils/cn'
import { PrizeLimitsFields } from './PrizeLimitsFields'

/** When a prize can be won, in one line that opens: whenever the shop is open, or only in some hours. */
export function PrizeWhen({
  limits,
  onLimits,
}: {
  limits: PrizeLimits
  onLimits: (value: PrizeLimits) => void
}) {
  const [open, setOpen] = useState(false)
  return (
    <div className="rounded-2xl border border-border">
      <button
        type="button"
        aria-expanded={open}
        onClick={() => setOpen(!open)}
        className="flex min-h-12 w-full items-center gap-2.5 rounded-2xl px-3 py-2 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Clock className="size-5 shrink-0 text-primary" aria-hidden />
        <span className="min-w-0 flex-1">
          <span className="block text-caption font-bold text-foreground">Time</span>
          <span className="block text-small text-text-secondary">{limitsLabel(limits) ?? 'Every day, shop open to close'}</span>
        </span>
        <ChevronDown
          className={cn('size-5 shrink-0 text-text-secondary transition-transform', open && 'rotate-180')}
          aria-hidden
        />
      </button>
      <AnimatePresence initial={false}>
        {open && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-4 border-t border-dashed border-border p-3">
              <PrizeLimitsFields value={limits} onChange={onLimits} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
