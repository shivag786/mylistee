import type { Cart } from './cartStore'
import type { PlaceOrderPayload } from './customerOrderService'

/** The cart's lines as the order API takes them (sizes and add-ons included). */
export function orderLines(cart: Cart): PlaceOrderPayload['items'] {
  return cart.items.map((i) => ({
    type: i.type,
    id: i.id,
    quantity: i.quantity,
    ...(i.options ? { variant: i.options.variantId ?? undefined, addons: i.options.addonIds } : {}),
  }))
}
