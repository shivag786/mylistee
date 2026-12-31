import { AnimatePresence, motion } from 'framer-motion'
import { Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Switch } from '@/components/ui/switch'
import { limitsLabel } from '@/features/owner/prizeTime'
import { formatRupees } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'
import { normalPrice, prizeKey, prizeName } from '../prizeDraft'
import type { GameDish, PrizeDraft } from '../types'
import { PrizeRow } from './PrizeRow'

/** The prizes for so many layers, with a switch: the shop gives them there or not. */
export function PrizeBox({
  layers,
  title,
  hint,
  on,
  onSwitch,
  prizes,
  max,
  ideas,
  menu,
  onNew,
  onAdd,
  onEdit,
  onRemove,
}: {
  layers: number
  title: string
  hint: string
  on: boolean
  onSwitch: (on: boolean) => void
  prizes: PrizeDraft[]
  max: number
  /** Ready ones, one tap away while there is room. */
  ideas: PrizeDraft[]
  menu: GameDish[]
  onNew: (kind: PrizeDraft['kind']) => void
  onAdd: (prize: PrizeDraft) => void
  onEdit: (prize: PrizeDraft) => void
  onRemove: (prize: PrizeDraft) => void
}) {
  return (
    <section
      aria-label={title}
      className={cn('rounded-card border-2 p-3 sm:p-4', on ? 'border-primary/40' : 'border-border')}
    >
      <label className="flex items-center gap-3">
        <span
          aria-hidden
          className={cn(
            'grid size-12 shrink-0 place-items-center rounded-full text-title font-extrabold',
            on ? 'bg-gold text-gold-foreground' : 'bg-surface-muted text-text-secondary',
          )}
        >
          {layers}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block text-body font-bold leading-tight text-foreground">{title}</span>
          <span className="block text-caption text-text-secondary">{hint}</span>
        </span>
        <Switch checked={on} onCheckedChange={onSwitch} aria-label={title} />
      </label>
      <AnimatePresence initial={false}>
        {on && (
          <motion.div
            initial={{ height: 0, opacity: 0 }}
            animate={{ height: 'auto', opacity: 1 }}
            exit={{ height: 0, opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="overflow-hidden"
          >
            <div className="space-y-3 pt-3">
              {prizes.length > 0 && (
                <ul className="space-y-2">
                  <AnimatePresence initial={false}>
                    {prizes.map((p) => (
                      <PrizeRow
                        key={prizeKey(p, menu)}
                        kind={p.kind}
                        name={prizeName(p, menu)}
                        normal={normalPrice(p, menu) ?? 0}
                        price={p.price}
                        note={limitsLabel(p)}
                        onEdit={() => onEdit(p)}
                        onRemove={() => onRemove(p)}
                      />
                    ))}
                  </AnimatePresence>
                </ul>
              )}
              {ideas.length > 0 && prizes.length < max && (
                <div className="space-y-1.5">
                  <p className="text-caption font-semibold text-text-secondary">Ideas from your menu</p>
                  <div className="flex flex-wrap gap-2">
                    {ideas.map((idea) => (
                      <Button
                        key={prizeKey(idea, menu)}
                        size="sm"
                        className="h-auto min-h-11 whitespace-normal py-2 text-left leading-tight"
                        leftIcon={<Plus className="size-4 shrink-0" />}
                        onClick={() => onAdd(idea)}
                      >
                        {prizeName(idea, menu)} for {formatRupees(idea.price)}
                      </Button>
                    ))}
                  </div>
                </div>
              )}
              {prizes.length < max && (
                <div className="grid grid-cols-2 gap-2 sm:max-w-md">
                  {(['product', 'combo'] as const).map((kind) => (
                    <Button
                      key={kind}
                      variant="outline"
                      size="md"
                      className="px-2"
                      leftIcon={<Plus className="size-4" />}
                      onClick={() => onNew(kind)}
                    >
                      {kind === 'product' ? 'Dish discount' : 'Combo'}
                    </Button>
                  ))}
                </div>
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  )
}
