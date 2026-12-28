import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Eye, EyeOff, Phone } from 'lucide-react'
import { cn } from '@/utils/cn'
import { telHref } from '../orderStage'

interface CustomerPhoneProps {
  /** The number with most of it hidden: "XXXXXXX210", "••3210". Left out: the whole number shows, with no eye. */
  half?: string | null
  /** The whole number, for the eye and the call button. */
  whole?: string | null
  /** Whom the call button rings, for screen readers. */
  name?: string | null
  className?: string
}

const ICON_BUTTON =
  '-my-2.5 grid size-11 shrink-0 place-items-center rounded-full outline-none hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary'

/** A customer's number: the eye shows all of it and hides it again, the phone calls it. */
export function CustomerPhone({ half, whole, name, className }: CustomerPhoneProps) {
  const reduce = useReducedMotion()
  const [opened, setOpened] = useState(false)
  if (!half && !whole) return null
  const shown = Boolean(whole) && (opened || !half)
  const Icon = shown ? EyeOff : Eye

  return (
    <span className={cn('inline-flex max-w-full items-center gap-1 text-caption tabular-nums text-text-secondary', className)}>
      {!whole && <Phone className="size-3.5 shrink-0" aria-hidden />}
      <motion.span
        key={shown ? 'whole' : 'half'}
        initial={reduce ? false : { opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
        className={shown ? 'select-all font-semibold text-foreground' : undefined}
      >
        {shown ? whole : half}
      </motion.span>
      {whole && (
        <span className="inline-flex shrink-0 items-center">
          {half && (
            <button
              type="button"
              onClick={() => setOpened(!opened)}
              aria-label={shown ? 'Hide the number' : 'Show the full number'}
              aria-pressed={shown}
              className={cn(ICON_BUTTON, 'text-primary')}
            >
              <Icon className="size-5" aria-hidden />
            </button>
          )}
          <a href={telHref(whole)} aria-label={`Call ${name || 'the customer'}`} title="Call" className={cn(ICON_BUTTON, 'text-success')}>
            <Phone className="size-[18px]" aria-hidden />
          </a>
        </span>
      )}
    </span>
  )
}
