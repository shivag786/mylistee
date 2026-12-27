import { Link } from 'react-router-dom'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { Check, Clock, Package, Printer, QrCode, ReceiptText, type LucideIcon } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Progress } from '@/components/ui/progress'
import { useShopSetup, type SetupStep } from '@/features/owner/hooks/useShopSetup'

const ICONS: Record<SetupStep['key'], LucideIcon> = { gst: ReceiptText, printer: Printer, menu: Package, timings: Clock, qr: QrCode }

/** What is still missing in the shop, each with its own button. Gone once all is done. */
export function ShopSetupCard() {
  const reduce = useReducedMotion()
  const setup = useShopSetup()
  if (!setup) return null
  const left = setup.steps.filter((s) => !s.done)
  const done = setup.steps.filter((s) => s.done)
  if (left.length === 0) return null

  return (
    <motion.section
      aria-label="Shop setup"
      initial={reduce ? false : { opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-3 rounded-card border border-gold/40 bg-gold-soft p-4"
    >
      <div className="flex items-baseline justify-between gap-3 px-1">
        <h2 className="text-body-lg font-bold text-foreground">Shop setup</h2>
        <span className="text-caption font-semibold text-foreground">
          {done.length} of {setup.steps.length} done
        </span>
      </div>
      <Progress value={(done.length / setup.steps.length) * 100} aria-label="Setup done" />
      <ul className="grid gap-2.5 md:grid-cols-2">
        <AnimatePresence initial={false}>
          {left.map((step) => {
            const Icon = ICONS[step.key]
            return (
              <motion.li
                key={step.key}
                layout={!reduce}
                exit={{ opacity: 0 }}
                className="flex items-center gap-3 rounded-2xl bg-surface p-3"
              >
                <span className="grid size-11 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">
                  <Icon className="size-5.5" aria-hidden />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="block font-semibold text-foreground">{step.label}</span>
                  <span className="block text-caption text-text-secondary">{step.hint}</span>
                  {step.key === 'printer' && (
                    <button type="button" onClick={setup.skipPrinter} className="min-h-8 text-caption font-semibold text-primary underline-offset-2 hover:underline">
                      I don’t print from here
                    </button>
                  )}
                </span>
                <Button asChild size="md" className="px-4">
                  <Link to={step.to}>{step.action}</Link>
                </Button>
              </motion.li>
            )
          })}
        </AnimatePresence>
      </ul>
      {done.length > 0 && (
        <p className="flex flex-wrap gap-x-4 gap-y-1.5 px-1 text-caption text-text-secondary">
          {done.map((s) => (
            <span key={s.key} className="inline-flex items-center gap-1.5">
              <Check className="size-4 text-success" strokeWidth={2.6} aria-hidden /> {s.label}
            </span>
          ))}
        </p>
      )}
    </motion.section>
  )
}
