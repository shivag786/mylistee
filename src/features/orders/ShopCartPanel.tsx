import { motion, useReducedMotion } from 'framer-motion'
import { afterOffer, hasCartGoal, useShopOffer, type ShopOffer } from '@/features/rewards/useShopOffer'
import { cn } from '@/utils/cn'
import { cartSubtotal, lineKey, openCartSheet, optionsLabel, useCart } from './cartStore'

/** "₹100 aur jodo, 10% off" with a bar: how far the cart is from its offer (the coupon picked, else the bill discount). */
export function CartGoal({ subtotal, offer, className }: { subtotal: number; offer: ShopOffer | null; className?: string }) {
  const reduce = useReducedMotion()
  if (!hasCartGoal(offer)) return null
  const { label, left, minBill, error } = offer
  const got = left === 0 && subtotal > 0 && !error
  return (
    <div className={cn('space-y-1.5', className)}>
      <p className={cn('text-small font-bold', got ? 'text-success' : error ? 'text-destructive' : 'text-foreground')}>
        {error ?? (got ? `${label} mil gaya!` : left > 0 ? `₹${left} aur jodo, ${label}` : `${label} chuna hai`)}
      </p>
      <div className="h-1.5 overflow-hidden rounded-full bg-surface-muted">
        <motion.div
          className={cn('h-full rounded-full', got ? 'bg-success' : 'bg-warning')}
          initial={reduce ? false : { width: 0 }}
          animate={{ width: `${minBill > 0 ? Math.min(100, (subtotal / minBill) * 100) : got ? 100 : 0}%` }}
        />
      </div>
    </div>
  )
}

/** The cart beside the menu on a laptop; phones and tablets have the bar at the bottom. */
export function ShopCartPanel({ slug }: { slug: string }) {
  const current = useCart()
  const mine = current?.businessSlug === slug ? current : null
  const total = cartSubtotal(mine)
  const offer = useShopOffer(slug)
  const saved = offer?.saved ?? 0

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
      <CartGoal subtotal={total} offer={offer} className="rounded-xl bg-background p-3" />
      {mine && (
        <>
          <div className="space-y-1 border-t border-border pt-3 font-bold text-foreground">
            {saved > 0 && (
              <p className="flex items-baseline justify-between gap-3 text-caption text-success">
                <span className="min-w-0 truncate">{offer?.code ? `Coupon ${offer.code}` : 'Bill discount'}</span> −₹{saved}
              </p>
            )}
            <p className="flex items-baseline justify-between">
              Total
              <span className="text-title font-extrabold">
                {saved > 0 && <s className="mr-2 text-caption font-semibold text-text-secondary">₹{total}</s>}₹{afterOffer(total, saved)}
              </span>
            </p>
          </div>
          <button type="button" onClick={openCartSheet} className="h-12 w-full rounded-button bg-primary text-body font-extrabold text-primary-foreground transition-colors hover:bg-primary-hover">
            Order karo
          </button>
        </>
      )}
    </aside>
  )
}
