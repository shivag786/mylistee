import type { Ref } from 'react'
import { motion } from 'framer-motion'
import { Package, Trash2, Utensils } from 'lucide-react'
import { formatRupees } from '@/features/wallet/coinMoney'
import type { PrizeDraft } from '../types'

interface PrizeRowProps {
  kind: PrizeDraft['kind']
  name: string
  normal: number
  price: number
  onRemove: () => void
  ref?: Ref<HTMLLIElement>
}

/** One prize while the shop sets up a game: its price before and for the winner, and a bin. */
export function PrizeRow({ kind, name, normal, price, onRemove, ref }: PrizeRowProps) {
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
      <span className="line-clamp-2 min-w-0 flex-1 text-caption font-bold leading-tight">
        {name}
      </span>
      <span className="shrink-0 text-right text-caption">
        <s className="opacity-70">{formatRupees(normal)}</s>{' '}
        <b className="text-body">{formatRupees(price)}</b>
      </span>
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
