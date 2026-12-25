import { afterOffer, useShopOffer } from '@/features/rewards/useShopOffer'
import { CartOffers } from './CartOffers'
import { cartSubtotal, lineKey, openCartSheet, optionsLabel, useCart } from './cartStore'

/** The cart beside the menu on a laptop; phones and tablets have the bar at the bottom. */
export function ShopCartPanel({ slug }: { slug: string }) {
  const current = useCart()
  const mine = current?.businessSlug === slug ? current : null
  const total = cartSubtotal(mine)
  const offer = useShopOffer(slug)
  const saved = offer?.saved ?? 0

  return (
    <aside aria-label="Your order" className="sticky top-20 hidden w-80 shrink-0 space-y-4 rounded-card border border-border bg-surface p-5 lg:block">
      <h2 className="text-body-lg font-extrabold text-foreground">Your order</h2>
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
        <p className="text-caption text-text-secondary">Add something from the menu and it shows here.</p>
      )}
      {mine && <CartOffers slug={slug} className="rounded-xl bg-background p-3" />}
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
            Order now
          </button>
        </>
      )}
    </aside>
  )
}
