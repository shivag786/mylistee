import {
  SuggestionsBox,
  type DishSuggestion,
  type OptionSuggestion,
} from '@/features/orders/CartSuggestions'
import { WaitBox } from '@/features/orders/WaitSuggestions'
import type { SuggestedDish } from '@/features/orders/customerOrderService'
import type { Product, ProductOption } from '@/features/owner/productTypes'
import type { UpsellSetup } from '@/features/owner/services/serviceSettingsService'
import { CustomerPreview } from './CustomerPreview'

const noop = () => undefined

function card(p: Product): SuggestedDish {
  return {
    id: p.id,
    name: p.name,
    price: p.effectivePrice ?? p.sellingPrice,
    imageUrl: p.imageUrl,
    foodType: p.foodType,
    hasOptions: p.variants.length > 0 || p.addons.length > 0,
    variant: null,
  }
}

const sizeName = (v: ProductOption) => [v.type, v.name, v.qty].filter(Boolean).join(' · ')

/**
 * The suggestions as a customer gets them, made from the shop's own dishes and
 * the switches as they stand (saved or not). Only what would really show is
 * drawn; the notes say what is missing.
 */
export function UpsellPreview({ setup, dishes }: { setup: UpsellSetup; dishes: Product[] }) {
  const on = setup.switches
  const byId = new Map(dishes.map((d) => [d.id, d]))
  const notes: string[] = []
  const options: OptionSuggestion[] = []
  const items: DishSuggestion[] = []

  const pair = setup.pairs.find(
    (r) => byId.has(r.productId) && r.pairsWith.some((id) => byId.has(id)),
  )
  const inCart =
    byId.get(pair?.productId ?? '') ?? dishes.find((d) => d.addons.length > 0) ?? dishes[0]
  const target = (id: string) => ({ type: 'product' as const, id, variant: null, addons: [] })

  if (on.addons) {
    const dish = inCart?.addons.length ? inCart : dishes.find((d) => d.addons.length > 0)
    const addon = dish && [...dish.addons].sort((a, b) => a.price - b.price)[0]
    if (dish && addon) {
      options.push({
        kind: 'addon',
        for: target(dish.id),
        addon,
        label: `Add ${addon.name} to ${dish.name}`,
        price: addon.price,
      })
    } else notes.push('Extras: add add-ons to a dish first.')
  }
  if (on.upgrade) {
    const dish = dishes.find((d) => d.variants.length > 1)
    const sizes = dish ? [...dish.variants].sort((a, b) => a.sellingPrice - b.sellingPrice) : []
    const next = sizes.find((v) => v.sellingPrice > sizes[0].sellingPrice)
    if (dish && next) {
      const extra = Math.round((next.sellingPrice - sizes[0].sellingPrice) * 100) / 100
      options.push({
        kind: 'upgrade',
        for: target(dish.id),
        variant: { id: next.id, name: sizeName(next) },
        label: `₹${extra} more: ${sizeName(next)} ${dish.name}`,
        price: extra,
      })
    } else notes.push('Bigger size: add sizes to a dish first.')
  }

  const used = new Set([inCart?.id])
  const push = (p: Product | undefined, reason: DishSuggestion['reason'], label: string) => {
    if (!p || used.has(p.id)) return
    used.add(p.id)
    items.push({ kind: 'item', reason, label, product: card(p) })
  }
  if (on.target) {
    push(
      dishes.find((d) => !used.has(d.id) && !pair?.pairsWith.includes(d.id)),
      'target',
      'Add this and get your bill discount',
    )
    notes.push('Reach the bill discount: shows when you run a bill discount.')
  }
  if (on.pairs) {
    if (pair && inCart)
      pair.pairsWith.forEach((id) => push(byId.get(id), 'pairs', `Goes well with ${inCart.name}`))
    else notes.push('Goes well with: pick a dish and what goes with it.')
  }
  if (on.together) {
    push(
      dishes.find((d) => !used.has(d.id)),
      'together',
      'People here often take this too',
    )
    notes.push('People also take: the dish comes from your own orders.')
  }

  const wait: DishSuggestion[] = on.wait
    ? setup.waitItems.flatMap((id) => {
        const p = byId.get(id)
        return p
          ? [
              {
                kind: 'item' as const,
                reason: 'wait' as const,
                label: 'While you wait',
                product: card(p),
              },
            ]
          : []
      })
    : []
  if (on.wait && wait.length === 0) notes.push('While you wait: pick at least one dish.')

  const cartShown = options.length > 0 || items.length > 0
  return (
    <CustomerPreview
      note={
        notes.length > 0 && (
          <span className="block space-y-1">
            {notes.map((n) => (
              <span key={n} className="block">
                • {n}
              </span>
            ))}
          </span>
        )
      }
    >
      {cartShown && inCart && (
        <>
          <p className="text-small font-semibold text-text-muted">In the cart</p>
          <div className="flex items-center justify-between rounded-xl border border-border bg-surface p-2.5 text-caption">
            <span className="truncate font-semibold text-foreground">1 × {inCart.name}</span>
            <span className="font-bold">₹{card(inCart).price}</span>
          </div>
          <SuggestionsBox options={options} dishes={items} onOption={noop} onDish={noop} />
        </>
      )}
      {wait.length > 0 && (
        <>
          <p className="text-small font-semibold text-text-muted">After ordering</p>
          <WaitBox dishes={wait} busy={null} onAdd={noop} />
        </>
      )}
      {!cartShown && wait.length === 0 && (
        <p className="py-6 text-center text-caption text-text-secondary">
          {dishes.length === 0
            ? 'Add dishes to your menu to see suggestions.'
            : 'No suggestions are shown.'}
        </p>
      )}
    </CustomerPreview>
  )
}
