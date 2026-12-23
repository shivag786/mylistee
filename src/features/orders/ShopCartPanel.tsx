import { motion, useReducedMotion } from 'framer-motion'
import type { ShopPerks } from '@/features/rewards/types'
import { cn } from '@/utils/cn'
import { cartSubtotal, lineKey, openCartSheet, optionsLabel, useCart } from './cartStore'

/** "₹100 aur jodo, 10% off" with a bar: how far the cart is from the shop's bill discount. */
export function CartGoal({ subtotal, discount, className }: { subtotal: number; discount: ShopPerks['billDiscount'] | undefined; className?: string }) {
  const reduce = useReducedMotion()
  if (!discount || discount.minBill <= 0) return null
  const left = Math.ceil(discount.minBill - subtotal)
  const got = left <= 0
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className={cn('text-small font-bold', got ? 'text-success' : 'text-foreground')}>
        {got ? `${discount.label} mil gaya!` : `₹${left} aur jodo, ${discount.label}`}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          className={cn('h-full rounded-full', got ? 'bg-success' : 'bg-warning')}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${Math.min(100, (subtotal / discount.minBill) * 100)}%` }}
        />
      </div>
    </div>
  )
}

/** The cart beside the menu on a laptop; phones and tablets have the bar at the bottom. */
export function ShopCartPanel({ slug, discount }: { slug: string; discount: ShopPerks['billDiscount'] | undefined }) {
  const current = useCart()
  const mine = current?.businessSlug === slug ? current : null
  const total = cartSubtotal(mine)

  return (
    <aside aria-label="Aapka order" className="sticky top-20 hidden w-80 shrink-0 space-y-4 rounded-card border border-border bg-surface p-5 lg:block">
      <h2 className="text-body-lg font-extrabold text-foreground">Aapka order</h2>
      {mine ? (
        <ul className="max-h-[40vh] space-y-2.5 overflow-y-auto">
          {mine.items.map((item) => (
            <li key={lineKey(item)} className="flex justify-between gap-3 text-caption">
              <span className="min-w-0 font-semibold text-foreground">
                {item.quantity} × {item.name}
                {item.options && <span className="block text-small font-normal text-text-secondary">{optionsLabel(item.options)}</span>}
              </span>
              <span className="shrink-0 font-bold text-foreground">₹{item.unitPrice * item.quantity}</span>
            </li>
          ))}
        </ul>
      ) : (
        <p className="text-caption text-text-secondary">Menu se kuch add karo, yahan dikhega.</p>
      )}
      <CartGoal subtotal={total} discount={discount} className="rounded-xl bg-background p-3" />
      {mine && (
        <>
          <p className="flex items-baseline justify-between border-t border-border pt-3 font-bold text-foreground">
            Total <span className="text-title font-extrabold">₹{total}</span>
          </p>
          <button type="button" onClick={openCartSheet} className="h-12 w-full rounded-button bg-primary text-body font-extrabold text-primary-foreground transition-colors hover:bg-primary-hover">
            Order karo
          </button>
        </>
      )}
    </aside>
  )
}
