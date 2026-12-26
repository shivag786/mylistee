import { AnimatePresence, motion } from 'framer-motion'
import { SegmentedControl } from '@/components/navigation/SegmentedControl'
import { Card } from '@/components/ui/card'
import { Switch } from '@/components/ui/switch'
import { useBetterLuck } from '@/features/owner/hooks/useGrow'
import type { BetterLuck, GrowSummary } from '@/features/owner/services/growService'

const LABEL: Record<BetterLuck, string> = { off: 'Off', rarely: 'Rarely', sometimes: 'Sometimes' }

/** The shop's switch for "better luck next time" on the wheel; off, every spin gives something. */
export function BetterLuckCard({ spin }: { spin: GrowSummary['spin'] }) {
  const save = useBetterLuck()
  if (!spin.betterLuck || !spin.betterLuckChoices) return null
  const levels = spin.betterLuckChoices.filter((l) => l !== 'off')
  const now = save.isPending ? save.variables : spin.betterLuck
  const on = now !== 'off'
  return (
    <Card padding="sm" className="space-y-3 sm:p-5">
      <label className="flex items-start gap-3">
        <span className="min-w-0 flex-1">
          <span className="block text-body font-bold text-foreground">“Better luck next time”</span>
          <span className="block text-caption text-text-secondary">
            {on
              ? 'Some spins win nothing. Most still win a gift.'
              : 'Off: every spin wins a gift. Switch on if some should win nothing.'}
          </span>
        </span>
        <Switch
          checked={on}
          disabled={save.isPending}
          onCheckedChange={(next) => save.mutate(next ? levels[0] : 'off')}
          aria-label="Better luck next time"
        />
      </label>
      <AnimatePresence initial={false}>
        {on && (
          <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}>
            <SegmentedControl<BetterLuck>
              ariaLabel="How often"
              className="grid w-full grid-cols-2 sm:inline-grid sm:w-72"
              options={levels.map((l) => ({ value: l, label: LABEL[l] }))}
              value={now}
              onChange={(l) => l !== now && save.mutate(l)}
            />
          </motion.div>
        )}
      </AnimatePresence>
    </Card>
  )
}
