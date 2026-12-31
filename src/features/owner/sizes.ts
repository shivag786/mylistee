/**
 * Half and Full as dishes of their own. Where the owner picks from the menu,
 * every size is one line with its own price; the id carries both parts, so a
 * list, a basket or a prize never has to know about sizes.
 */
import type { Product, ProductOption } from './productTypes'

const JOIN = '~'

export const sizedId = (productId: string, variant?: string | null) =>
  variant ? `${productId}${JOIN}${variant}` : productId

/** The dish and the size an id stands for. */
export function splitSizedId(id: string): { productId: string; variant: string | null } {
  const [productId, variant] = id.split(JOIN)
  return { productId, variant: variant || null }
}

/** "Fried · Half · 6 pcs": whichever the owner filled in, as the server writes it. */
export const sizeLabel = (v: Pick<ProductOption, 'type' | 'name' | 'qty'>) =>
  [v.type, v.name, v.qty].filter(Boolean).join(' · ')

/** The size of a line from `bySize`, for its small tag; and the dish name without it. */
export interface SizedProduct extends Product {
  size: string | null
  dishName: string
}

/** The menu with every size as a line of its own: "Momos (Half)", "Momos (Full)". */
export function bySize(products: Product[]): SizedProduct[] {
  return products.flatMap((p): SizedProduct[] =>
    (p.variants ?? []).length === 0
      ? [{ ...p, size: null, dishName: p.name }]
      : p.variants.map((v) => ({
          ...p,
          id: sizedId(p.id, v.id),
          name: `${p.name} (${sizeLabel(v)})`,
          dishName: p.name,
          size: sizeLabel(v),
          mrp: null,
          sellingPrice: v.sellingPrice,
          effectivePrice: v.effectivePrice ?? v.sellingPrice,
        })),
  )
}
