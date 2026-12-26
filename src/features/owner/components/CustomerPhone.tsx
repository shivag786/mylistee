import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Eye, EyeOff, Phone } from 'lucide-react'
import type { CustomerOffer } from '../services/redemptionService'

/** The customer's number, half hidden; the eye shows all of it and hides it again. */
export function CustomerPhone({ offer }: { offer: Pick<CustomerOffer, 'customerPhone' | 'customerPhoneFull'> }) {
  const reduce = useReducedMotion()
  const [whole, setWhole] = useState(false)
  if (!offer.customerPhone) return null
  const Icon = whole ? EyeOff : Eye

  return (
    <span className="inline-flex max-w-full items-center gap-1 text-caption tabular-nums text-text-secondary">
      <Phone className="size-3.5 shrink-0" aria-hidden />
      <motion.span
        key={whole ? 'whole' : 'half'}
        initial={reduce ? false : { opacity: 0.4 }}
        animate={{ opacity: 1 }}
        transition={{ duration: 0.12 }}
        className={whole ? 'select-all font-semibold text-foreground' : undefined}
      >
        {whole ? offer.customerPhoneFull : offer.customerPhone}
      </motion.span>
      {offer.customerPhoneFull && (
        <button
          type="button"
          onClick={() => setWhole(!whole)}
          aria-label={whole ? 'Hide the number' : 'Show the full number'}
          aria-pressed={whole}
          className="-my-2.5 grid size-11 shrink-0 place-items-center rounded-full text-primary outline-none hover:bg-primary-soft focus-visible:ring-2 focus-visible:ring-primary"
        >
          <Icon className="size-5" aria-hidden />
        </button>
      )}
    </span>
  )
}
