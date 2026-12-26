import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { ChevronDown, Clock } from 'lucide-react'
import {
  CUSTOM,
  SPIN_LENGTHS,
  customTimes,
  limitsLabel,
  windowWords,
  type PrizeLimits,
  type RunWindow,
} from '@/features/owner/prizeTime'
import { cn } from '@/utils/cn'
import { PrizeLimitsFields } from './PrizeLimitsFields'
import { RunWindowPicker } from './RunWindowPicker'
import { untilLabel } from './growTime'

/** When a prize can be won, in one line that opens: how long it runs (the wheel only), its hours and how many a day. */
export function PrizeWhen({
  limits,
  onLimits,
  run,
  onRun,
  fixed = false,
}: {
  limits: PrizeLimits
  onLimits: (value: PrizeLimits) => void
  /** Absent for a game: there the whole game has one time. */
  run?: RunWindow
  onRun?: (value: RunWindow) => void
  /** A saved prize: its own start and end only, no ready lengths. */
  fixed?: boolean
}) {
  const times = run && customTimes(run)
  // A saved prize whose time is over opens on it: that has to change first.
  const [open, setOpen] = useState(run?.length === CUSTOM && !times)
  const runs =
    run &&
    (run.length !== CUSTOM
      ? `Runs ${windowWords(run)}`
      : times
        ? untilLabel(times.till.toISOString())
        : 'Set the time')
  const words = [runs, limitsLabel(limits) ?? 'All day, no limit'].filter(Boolean).join(' · ')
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
          <span className="block text-caption font-bold text-foreground">Time and count</span>
          <span className="block text-small text-text-secondary">{words}</span>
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
              {run && onRun && (
                <div className="space-y-2">
                  <p className="text-caption font-semibold text-foreground">How long does it run?</p>
                  <RunWindowPicker
                    label="How long it runs"
                    options={fixed ? [] : SPIN_LENGTHS}
                    value={run}
                    onChange={onRun}
                  />
                </div>
              )}
              <PrizeLimitsFields value={limits} onChange={onLimits} />
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  )
}
