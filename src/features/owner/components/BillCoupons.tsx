import { motion } from 'framer-motion'
import { Check, Ticket, X } from 'lucide-react'
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from '@/components/ui/accordion'
import { Button } from '@/components/ui/button'
import { cn } from '@/utils/cn'
import type { BillCoupon } from '../payMessage'

const money = (n: number) => `₹${(Math.round(n * 100) / 100).toLocaleString('en-IN')}`
const day = (iso: string) => new Date(iso).toLocaleDateString('en-IN', { day: 'numeric', month: 'short', year: 'numeric' })

/**
 * The customer's own coupons at this shop, on the final bill: closed until
 * tapped, each with its end date, one applied at a time. The applied one
 * stays in view with Remove even while the list is closed.
 */
export function BillCoupons({
  coupons,
  applied,
  onApply,
  onRemove,
}: {
  coupons: BillCoupon[]
  applied: { code: string; saves: number } | null
  onApply: (code: string) => void
  onRemove: () => void
}) {
  const ready = coupons.filter((c) => c.usable).length
  return (
    <motion.section
      initial={{ opacity: 0, y: -6 }}
      animate={{ opacity: 1, y: 0 }}
      aria-label="Customer's coupons"
      className="overflow-hidden rounded-xl border border-primary/40"
    >
      {applied && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} role="status" className="flex items-center gap-2 bg-success-soft px-3 py-2">
          <Check className="size-4 shrink-0 text-success" aria-hidden />
          <p className="min-w-0 flex-1 text-caption">
            <b className="break-all">{applied.code}</b> applied · saves <b>{money(applied.saves)}</b>
          </p>
          <Button size="sm" variant="outline" leftIcon={<X className="size-3.5" />} onClick={onRemove} aria-label={`Remove coupon ${applied.code}`}>
            Remove
          </Button>
        </motion.div>
      )}
      {coupons.length > 0 && (
        <Accordion type="single" collapsible>
          <AccordionItem value="coupons">
            <AccordionTrigger className="items-center px-3 py-2.5 text-caption font-bold hover:no-underline">
              <span className="flex min-w-0 items-center gap-2">
                <Ticket className="size-4 shrink-0 text-primary" aria-hidden />
                Customer&apos;s coupons ({coupons.length})
                <span className={cn('shrink-0 whitespace-nowrap rounded-full px-2 py-0.5 text-small font-semibold', ready ? 'bg-success-soft text-success' : 'bg-surface-muted text-text-muted')}>
                  {ready ? `${ready} ready` : 'None ready'}
                </span>
              </span>
            </AccordionTrigger>
            <AccordionContent className="space-y-1.5 px-2 pb-2">
              {coupons.map((c) => {
                const on = applied?.code === c.code
                return (
                  <div key={c.code} className={cn('flex items-center gap-2 rounded-lg p-2.5', on ? 'bg-success-soft' : 'bg-surface-muted/70')}>
                    <div className={cn('min-w-0 flex-1', !c.usable && !on && 'opacity-80')}>
                      <p className="text-caption font-bold text-foreground">
                        {c.label}
                        {c.minBill ? <span className="font-normal text-text-secondary"> on {money(c.minBill)}+</span> : null}
                      </p>
                      <p className="break-all text-small text-text-secondary">
                        <span className="font-mono font-semibold">{c.code}</span>
                        {c.title ? ` · ${c.title}` : ''}
                      </p>
                      {c.expiresAt ? (
                        <p className="text-small font-semibold text-destructive">
                          {c.expired ? 'Expired on' : 'Expires on'} {day(c.expiresAt)}
                        </p>
                      ) : (
                        <p className="text-small text-text-muted">No end date</p>
                      )}
                      {!c.usable && !c.expired && c.reason && <p className="text-small font-semibold text-warning">{c.reason}</p>}
                    </div>
                    {on ? (
                      <Button size="sm" variant="ghost" onClick={onRemove}>
                        Remove
                      </Button>
                    ) : c.usable ? (
                      <Button size="sm" onClick={() => onApply(c.code)} aria-label={`Apply coupon ${c.code}`}>
                        Apply
                      </Button>
                    ) : (
                      <span className="shrink-0 rounded-full border border-border px-2 py-1 text-small font-semibold text-text-muted">
                        {c.expired ? 'Expired' : 'Can’t use'}
                      </span>
                    )}
                  </div>
                )
              })}
            </AccordionContent>
          </AccordionItem>
        </Accordion>
      )}
    </motion.section>
  )
}
