import { motion } from 'framer-motion'
import { Check } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { PayWay, PayWayLook } from './payWays'

interface PayWayTilesProps<W extends PayWay> {
  ways: (PayWayLook & { key: W })[]
  value: W | null
  onChange: (way: W) => void
  label: string
  /** Small, for one line of a list. */
  small?: boolean
  className?: string
}

/** How it was paid, each way in its own colour. */
export function PayWayTiles<W extends PayWay>({ ways, value, onChange, label, small, className }: PayWayTilesProps<W>) {
  return (
    <div className={cn('grid gap-2', className)} role="radiogroup" aria-label={label}>
      {ways.map((w) => (
        <motion.button
          key={w.key}
          type="button"
          role="radio"
          aria-checked={value === w.key}
          whileTap={{ scale: 0.96 }}
          onClick={() => onChange(w.key)}
          className={cn(
            'flex items-center justify-center gap-1.5 border-2 font-bold transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2',
            small ? 'min-h-11 rounded-xl px-2 text-small' : 'min-h-16 rounded-2xl px-3 text-body',
            value === w.key ? w.on : w.off,
          )}
        >
          <w.icon className={small ? 'size-4' : 'size-5'} aria-hidden /> {w.label}
          {!small && value === w.key && <Check className="size-5" aria-hidden />}
        </motion.button>
      ))}
    </div>
  )
}
