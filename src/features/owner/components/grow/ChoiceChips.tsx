import { motion } from 'framer-motion'
import { cn } from '@/utils/cn'

/** One of a few, as chips that wrap: for more choices than fit in one row on a phone. */
export function ChoiceChips({
  label,
  options,
  value,
  onChange,
}: {
  label: string
  options: { value: string; label: string }[]
  value: string
  onChange: (value: string) => void
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-2">
      {options.map((o) => (
        <motion.button
          key={o.value}
          type="button"
          whileTap={{ scale: 0.96 }}
          aria-pressed={o.value === value}
          onClick={() => onChange(o.value)}
          className={cn(
            'min-h-11 rounded-full border px-4 text-caption font-bold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary/40',
            o.value === value
              ? 'border-primary bg-primary text-primary-foreground'
              : 'border-border-strong bg-surface text-foreground',
          )}
        >
          {o.label}
        </motion.button>
      ))}
    </div>
  )
}
