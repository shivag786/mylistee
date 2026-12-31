import { useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { Gift, Pencil } from 'lucide-react'
import type { GameDish } from '@/features/games/types'
import { formatRupees } from '@/features/wallet/coinMoney'
import { DishPicker } from './DishPicker'
import { SizeTag } from './SizeTag'

interface GiftPickerProps {
  /** What can be given free: never the dishes the customer is buying. */
  gifts: GameDish[]
  /** The picked one's id. */
  value: string | null
  onPick: (id: string) => void
}

/** Pick the free item: the menu with photos and search, then only the picked one, with Change. */
export function GiftPicker({ gifts, value, onPick }: GiftPickerProps) {
  const picked = gifts.find((g) => g.productId === value)
  const [open, setOpen] = useState(!picked)
  const listing = open || !picked

  if (gifts.length === 0)
    return (
      <p className="rounded-xl bg-surface-muted px-3 py-2.5 text-caption text-text-secondary">
        Nothing else on your menu to give free. Add one more item first.
      </p>
    )

  return (
    <div className="space-y-2" role="group" aria-label="Free item">
      <p className="text-caption font-semibold text-foreground">Which item is free?</p>
      <AnimatePresence initial={false} mode="wait">
        {listing ? (
          <motion.div
            key="list"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            className="overflow-hidden rounded-2xl border border-border px-4 pt-3"
          >
            <DishPicker
              menu={gifts}
              picked={picked ? [{ productId: picked.productId, quantity: 1 }] : []}
              several={false}
              onToggle={(d) => {
                onPick(d.productId)
                setOpen(false)
              }}
              onCount={() => undefined}
              className="h-80"
            />
          </motion.div>
        ) : (
          <motion.button
            key="picked"
            type="button"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.15 }}
            onClick={() => setOpen(true)}
            className="flex min-h-16 w-full items-center gap-3 rounded-2xl border-2 border-primary bg-primary-soft p-2 pr-3 text-left outline-none focus-visible:ring-2 focus-visible:ring-primary"
          >
            <span className="grid size-12 shrink-0 place-items-center overflow-hidden rounded-xl bg-surface text-primary">
              {picked.imageUrl ? (
                <img src={picked.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
              ) : (
                <Gift className="size-5" aria-hidden />
              )}
            </span>
            <span className="min-w-0 flex-1">
              <span className="flex flex-wrap items-center gap-x-1.5 gap-y-1 text-caption font-bold leading-tight text-foreground">
                {picked.dishName ?? picked.name} <SizeTag size={picked.size} />
              </span>
              <span className="text-small text-text-secondary">
                You give an item worth <b className="text-foreground">{formatRupees(picked.price)}</b>
              </span>
            </span>
            <span className="inline-flex shrink-0 items-center gap-1 text-caption font-bold text-primary">
              <Pencil className="size-4" aria-hidden /> Change
            </span>
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  )
}
