import { motion, useReducedMotion } from 'framer-motion'
import { ArrowRight } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { formatRupees } from '@/features/wallet/coinMoney'
import { cn } from '@/utils/cn'

/** Making a prize where the menu and the price do not fit together: one after the other. */
export type PickStep = 'dishes' | 'price'

const STEPS: { id: PickStep; label: string }[] = [
  { id: 'dishes', label: '1. Choose' },
  { id: 'price', label: '2. Set price' },
]

/** Focus the sheet itself: a phone must not open its keyboard on the menu search. */
export function focusSheet(e: Event) {
  e.preventDefault()
  ;(e.currentTarget as HTMLElement).focus()
}

/** Where the shop is, and a tap to go to the other step. */
export function PickSteps({
  step,
  canPrice,
  onStep,
  className,
}: {
  step: PickStep
  /** Enough is picked to set a price. */
  canPrice: boolean
  onStep: (step: PickStep) => void
  className?: string
}) {
  const reduce = useReducedMotion()
  return (
    <div role="group" aria-label="Steps" className={cn('grid shrink-0 grid-cols-2 border-b border-border', className)}>
      {STEPS.map((s) => (
        <button
          key={s.id}
          type="button"
          aria-current={step === s.id ? 'step' : undefined}
          disabled={s.id === 'price' && !canPrice}
          onClick={() => onStep(s.id)}
          className={cn(
            'relative h-11 text-caption font-bold outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-primary',
            step === s.id ? 'text-primary' : 'text-text-secondary disabled:text-text-disabled',
          )}
        >
          {s.label}
          {step === s.id && (
            <motion.span
              layoutId={reduce ? undefined : 'pick-step'}
              className="absolute inset-x-0 bottom-0 h-0.5 bg-primary"
            />
          )}
        </button>
      ))}
    </div>
  )
}

/** Under the menu: what is picked so far, and on to the price. */
export function PickedBar({
  names,
  total,
  hint,
  canPrice,
  onNext,
  className,
}: {
  names: string[]
  total: number
  /** What is still missing, in words; empty when nothing is. */
  hint: string
  canPrice: boolean
  onNext: () => void
  className?: string
}) {
  return (
    <div
      className={cn(
        'flex shrink-0 items-center gap-3 border-t border-border bg-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] sm:px-5',
        className,
      )}
    >
      <div className="min-w-0 flex-1" aria-live="polite">
        {names.length > 0 && (
          <>
            <p className="line-clamp-2 text-caption font-bold leading-tight text-foreground">
              {names.join(' + ')}
            </p>
            {canPrice && (
              <p className="text-caption text-text-secondary">Main price {formatRupees(total)}</p>
            )}
          </>
        )}
        {hint && <p className="text-caption font-medium text-text-secondary">{hint}</p>}
      </div>
      <Button
        size="md"
        className="shrink-0 px-5"
        rightIcon={<ArrowRight className="size-4" />}
        disabled={!canPrice}
        onClick={onNext}
      >
        Next
      </Button>
    </div>
  )
}
