import type { Ref } from 'react'
import { motion } from 'framer-motion'
import { Package, Pencil, Trash2, Utensils } from 'lucide-react'
import { formatRupees } from '@/features/wallet/coinMoney'
import type { PrizeDraft } from '../types'

interface PrizeRowProps {
  kind: PrizeDraft['kind']
  name: string
  normal: number
  price: number
  /** Its hours and daily count, in words. */
  note?: string | null
  onEdit: () => void
  onRemove: () => void
  ref?: Ref<HTMLLIElement>
}

/** One prize while the shop sets up a game: its price before and for the winner, a pencil and a bin. */
export function PrizeRow({ kind, name, normal, price, note, onEdit, onRemove, ref }: PrizeRowProps) {
  const Icon = kind === 'combo' ? Package : Utensils
  return (
    <motion.li
      ref={ref}
      layout
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, scale: 0.96 }}
      className="flex items-center gap-3 rounded-2xl border border-border bg-gold-soft py-2 pl-3 pr-1 text-gold-foreground"
    >
      <Icon className="size-5 shrink-0" aria-hidden />
      <span className="min-w-0 flex-1 text-caption leading-tight">
        <span className="block break-words font-bold">{name}</span>
        <span className="block">
          <s className="opacity-70">{formatRupees(normal)}</s>{' '}
          <b className="text-body">{formatRupees(price)}</b>
        </span>
        {note && <span className="block text-small font-semibold">{note}</span>}
      </span>
      <button
        type="button"
        aria-label={`Change ${name}`}
        onClick={onEdit}
        className="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Pencil className="size-4" aria-hidden />
      </button>
      <button
        type="button"
        aria-label={`Remove ${name}`}
        onClick={onRemove}
        className="grid size-11 shrink-0 place-items-center rounded-full outline-none focus-visible:ring-2 focus-visible:ring-primary"
      >
        <Trash2 className="size-4" aria-hidden />
      </button>
    </motion.li>
  )
}
