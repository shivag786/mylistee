import { Pencil, Utensils, Star, Sparkles, EyeOff, Tag, Wallet } from 'lucide-react'
import { useAppConfig } from '@/hooks/useAppConfig'
import { useOwnerBusiness } from '../hooks/useOwner'
import { usePosFavourite } from '../hooks/useProducts'
import { shopEarning } from '@/features/rewards/format'
import { Card } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import { Switch } from '@/components/ui/switch'
import { IconButton } from '@/components/ui/icon-button'
import { cn } from '@/utils/cn'
import type { Product } from '../productTypes'
import { PROMOTION_STATUS_TONE, type Promotion } from '../promotionTypes'

interface ProductCardProps {
  product: Product
  onEdit: (product: Product) => void
  onToggleVisible: (product: Product, value: boolean) => void
  onToggleStock: (product: Product, value: boolean) => void
  onSmartOffer: (product: Product) => void
  /** Its offers: one for the whole dish, or one for some of its sizes each. */
  promotions?: Promotion[]
  onEditOffer: (promotion: Promotion) => void
  busy?: boolean
}

const FOOD_DOT: Record<string, string> = {
  veg: 'border-success text-success',
  non_veg: 'border-destructive text-destructive',
  egg: 'border-warning text-warning',
}

/** Owner product card (PHASE 7.2 §Product Card) — image, price, badges, quick actions. */
export function ProductCard({
  product,
  onEdit,
  onToggleVisible,
  onToggleStock,
  onSmartOffer,
  promotions = [],
  onEditOffer,
  busy,
}: ProductCardProps) {
  const hasOffer = Boolean(product.activeOffer)
  const effective = product.effectivePrice ?? product.sellingPrice
  // Room for one more offer while a size has none.
  const canAddOffer =
    promotions.every((p) => p.variants?.length) &&
    (product.variants.length === 0 ? promotions.length === 0 : product.variants.some((v) => !promotions.some((p) => p.variants?.includes(v.id))))
  // What the shop keeps per unit when paid online (known once /config loads);
  // cash keeps the full price — no commission on the subscription.
  const { data: config } = useAppConfig()
  const gatewayPercent = config?.payments?.gatewayFeePercent
  // "Online ₹x" only when this shop can actually be paid online on Listee.
  const { data: shop } = useOwnerBusiness()
  const online = shop?.onlinePayAvailable === true
  const favourite = usePosFavourite()
  const fav = !!product.posFavourite
  const earning =
    gatewayPercent != null
      ? shopEarning(hasOffer ? effective : product.sellingPrice, { platformPercent: 0, gatewayPercent })
      : null
  return (
    <Card className="flex h-full flex-col gap-2 p-0 overflow-hidden" padding="none">
      <div className="relative aspect-[4/3] w-full bg-surface-muted">
        {product.imageUrl ? (
          <img src={product.imageUrl} alt={product.name} loading="lazy" className="size-full object-cover" />
        ) : (
          <div className="grid size-full place-items-center text-text-muted">
            <Utensils className="size-7" aria-hidden />
          </div>
        )}
        {product.discountPercent > 0 && (
          <span className="absolute left-1.5 top-1.5 rounded-full bg-primary px-1.5 py-0.5 text-[10px] font-semibold text-primary-foreground">
            {product.discountPercent}% OFF
          </span>
        )}
        {product.stockQty != null && (
          <span
            className={cn(
              'absolute bottom-1.5 left-1.5 rounded-full px-2 py-0.5 text-[10px] font-bold shadow-sm',
              product.stockQty === 0
                ? 'bg-danger text-danger-foreground'
                : product.stockQty <= 5
                  ? 'bg-warning text-warning-foreground'
                  : 'bg-surface/95 text-foreground',
            )}
          >
            {product.stockQty === 0 ? 'Sold out' : `${product.stockQty} left`}
          </span>
        )}
        {/* Counter favourite: shown first in POS / Quick order. Customers never see it. */}
        <button
          type="button"
          onClick={() => favourite(product, !fav)}
          title={fav ? 'POS favourite — tap to remove' : 'Add to POS favourites'}
          aria-label={fav ? `Remove ${product.name} from POS favourites` : `Add ${product.name} to POS favourites`}
          aria-pressed={fav}
          className={cn(
            'absolute bottom-1.5 right-1.5 grid size-8 place-items-center rounded-full shadow-sm backdrop-blur',
            fav ? 'bg-amber-400 text-white' : 'bg-surface/90 text-text-muted hover:text-amber-500',
          )}
        >
          <Star className={cn('size-4', fav && 'fill-current')} />
        </button>
        {!product.isVisible && (
          <span className="absolute right-1.5 top-1.5 inline-flex items-center gap-1 rounded-full bg-dark/70 px-1.5 py-0.5 text-[10px] font-medium text-white backdrop-blur">
            <EyeOff className="size-2.5" aria-hidden /> Hidden
          </span>
        )}
      </div>

      <div className="flex flex-1 flex-col gap-1.5 px-3 pb-3">
        <div className="flex items-start gap-1.5">
          {product.foodType && (
            <span
              className={`mt-0.5 grid size-3 shrink-0 place-items-center rounded-[3px] border-2 ${FOOD_DOT[product.foodType] ?? ''}`}
              aria-label={product.foodType}
            >
              <span className="size-1 rounded-full bg-current" />
            </span>
          )}
          <div className="min-w-0 flex-1">
            <p className="break-words text-caption font-semibold leading-snug text-foreground">{product.name}</p>
            {product.categoryName && (
              <p className="break-words text-[11px] text-text-muted">{product.categoryName}</p>
            )}
          </div>
        </div>

        <div className="flex flex-wrap items-baseline gap-x-1.5">
          {hasOffer ? (
            <>
              <span className="text-caption font-bold text-success">₹{effective}</span>
              <span className="text-[11px] text-text-muted line-through">₹{product.sellingPrice}</span>
            </>
          ) : (
            <>
              <span className="text-caption font-bold text-foreground">₹{product.sellingPrice}</span>
              {product.mrp != null && product.mrp > product.sellingPrice && (
                <span className="text-[11px] text-text-muted line-through">₹{product.mrp}</span>
              )}
            </>
          )}
        </div>

        {earning && (
          <p
            className="flex items-start gap-1 text-[11px] leading-snug text-text-muted"
            title={online ? `Cash: full price. Online: after the ${gatewayPercent}% payment aggregator fee.` : 'You keep the full price.'}
          >
            <Wallet className="mt-px size-3 shrink-0" aria-hidden />
            <span className="break-words">
              {online ? 'Cash' : 'You get'} <span className="font-semibold text-success">₹{earning.cash}</span>
              {online && (
                <>
                  {' '}· Online <span className="font-semibold text-success">₹{earning.online}</span>
                </>
              )}
            </span>
          </p>
        )}

        {(product.variants.length > 0 || product.addons.length > 0) && (
          <p className="break-words text-[11px] font-medium text-text-secondary">
            {[
              product.variants.length > 0 && `${product.variants.length} sizes`,
              product.addons.length > 0 && `${product.addons.length} add-ons`,
            ]
              .filter(Boolean)
              .join(' · ')}
          </p>
        )}

        <div className="flex flex-wrap gap-1">
          {promotions.map((promotion) => (
            <button
              key={promotion.id}
              type="button"
              onClick={() => onEditOffer(promotion)}
              aria-label={`Edit offer: ${promotion.name}`}
              className="inline-flex rounded-full transition-opacity hover:opacity-80"
            >
              <Badge tone={PROMOTION_STATUS_TONE[promotion.status]} className="h-auto max-w-full gap-1 whitespace-normal py-0.5 text-left">
                <Tag className="size-3 shrink-0" aria-hidden />
                <span className="break-words">{promotion.name}</span>
                <Pencil className="size-3 shrink-0" aria-hidden />
              </Badge>
            </button>
          ))}
          {product.isTodaysSpecial && (
            <Badge tone="warning" className="gap-1">
              <Sparkles className="size-3" aria-hidden /> Special
            </Badge>
          )}
          {product.isBestseller && (
            <Badge tone="premium" className="gap-1">
              <Star className="size-3" aria-hidden /> Bestseller
            </Badge>
          )}
          {product.isRecommended && <Badge tone="info">Recommended</Badge>}
        </div>

        {canAddOffer && (
          <button
            type="button"
            onClick={() => onSmartOffer(product)}
            className="inline-flex items-center justify-center gap-1.5 rounded-full border border-dashed border-primary/50 py-1.5 text-small font-semibold text-primary transition-colors hover:bg-primary-soft"
          >
            <Tag className="size-3.5" aria-hidden /> Add offer
          </button>
        )}

        <div className="mt-auto space-y-2 border-t border-border pt-2">
          {/* Stock is what a busy kitchen flips most — a labelled switch, one tap. */}
          <label className="flex items-center justify-between gap-2">
            <span
              className={cn(
                'inline-flex items-center gap-1 text-[11px] font-bold',
                product.inStock ? 'text-success' : 'text-danger',
              )}
            >
              <span className="size-1.5 rounded-full bg-current" aria-hidden />
              {product.inStock ? 'In stock' : 'Out of stock'}
            </span>
            <Switch
              checked={product.inStock}
              onCheckedChange={(v) => onToggleStock(product, v)}
              disabled={busy}
              aria-label="In stock"
            />
          </label>
          <div className="flex items-center justify-between gap-2">
            <label className="flex items-center gap-2 text-[11px] font-semibold text-text-secondary">
              <Switch
                checked={product.isVisible}
                onCheckedChange={(v) => onToggleVisible(product, v)}
                disabled={busy}
                aria-label="Visible on menu"
              />
              On menu
            </label>
            <IconButton aria-label={`Edit ${product.name}`} size="sm" onClick={() => onEdit(product)}>
              <Pencil className="size-4" aria-hidden />
            </IconButton>
          </div>
        </div>
      </div>
    </Card>
  )
}
