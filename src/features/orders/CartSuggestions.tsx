/**
 * Suggestions in the cart: an extra on a dish, the next size up, and dishes
 * that go well with what is picked (the shop sets them up once). One tap each.
 */
import { useQuery } from '@tanstack/react-query'
import { Plus, Sparkles, ArrowUpCircle, Target, Utensils } from 'lucide-react'
import { cn } from '@/utils/cn'
import { cart, lineKey, type Cart, type CartItem } from './cartStore'
import { suggestionService, type PlaceOrderPayload, type Suggestion, type SuggestionTarget } from './customerOrderService'

interface Props {
  current: Cart
  lines: PlaceOrderPayload['items']
  /** Adding to a placed order: a bill-discount nudge would not apply. */
  addingTo: boolean
}

/** The cart line a suggestion was made for. */
function findLine(items: CartItem[], target: SuggestionTarget): CartItem | undefined {
  const want = [...target.addons].sort().join(',')
  return items.find(
    (i) =>
      i.type === 'product' &&
      i.id === target.id &&
      (i.options?.variantId ?? null) === (target.variant ?? null) &&
      [...(i.options?.addonIds ?? [])].sort().join(',') === want,
  )
}

export function CartSuggestions({ current, lines, addingTo }: Props) {
  const { data } = useQuery({
    queryKey: ['cart-suggestions', current.businessSlug, lines],
    queryFn: () => suggestionService.forCart(current.businessSlug, lines),
    staleTime: 60_000,
    placeholderData: (prev) => prev,
    retry: false,
  })

  const suggestions = (data ?? []).filter((s) => !(addingTo && s.kind === 'item' && s.reason === 'target'))
  const options = suggestions.filter((s): s is Extract<Suggestion, { kind: 'addon' | 'upgrade' }> => s.kind !== 'item')
  const dishes = suggestions.filter((s): s is Extract<Suggestion, { kind: 'item' }> => s.kind === 'item')
  if (options.length === 0 && dishes.length === 0) return null

  function applyOption(s: (typeof options)[number]) {
    const line = findLine(current.items, s.for)
    if (!line) return
    const o = line.options ?? { variantId: null, variantName: null, addonIds: [], addonNames: [] }
    const next =
      s.kind === 'addon'
        ? { ...o, addonIds: [...o.addonIds, s.addon.id], addonNames: [...o.addonNames, s.addon.name] }
        : { ...o, variantId: s.variant.id, variantName: s.variant.name }
    cart.setLineOptions(lineKey(line), next, Math.round((line.unitPrice + s.price) * 100) / 100)
  }

  function addDish(s: (typeof dishes)[number]) {
    const p = s.product
    cart.add(
      { slug: current.businessSlug, name: current.businessName },
      {
        type: 'product',
        id: p.id,
        name: p.name,
        imageUrl: p.imageUrl,
        unitPrice: p.price,
        ...(p.variant
          ? { options: { variantId: p.variant.id, variantName: p.variant.name, addonIds: [], addonNames: [] } }
          : {}),
      },
    )
  }

  return <SuggestionsBox options={options} dishes={dishes} onOption={applyOption} onDish={addDish} />
}

export type OptionSuggestion = Extract<Suggestion, { kind: 'addon' | 'upgrade' }>
export type DishSuggestion = Extract<Suggestion, { kind: 'item' }>

/** How the suggestions look: in the cart, and in the preview in the shop's settings. */
export function SuggestionsBox({
  options,
  dishes,
  onOption,
  onDish,
}: {
  options: OptionSuggestion[]
  dishes: DishSuggestion[]
  onOption: (s: OptionSuggestion) => void
  onDish: (s: DishSuggestion) => void
}) {
  return (
    <div className="min-w-0 space-y-2.5 rounded-2xl border border-amber-300 bg-amber-50/70 p-3 dark:border-amber-700 dark:bg-amber-950/30">
      <p className="flex items-center gap-1.5 text-caption font-bold text-foreground">
        <Sparkles className="size-4 text-amber-600" aria-hidden /> Make it better
      </p>

      {options.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {options.map((s) => (
            <button
              key={`${s.kind}-${s.for.id}-${s.kind === 'addon' ? s.addon.id : s.variant.id}`}
              type="button"
              onClick={() => onOption(s)}
              className="inline-flex items-center gap-1.5 rounded-full border border-amber-400 bg-white px-3 py-1.5 text-caption font-semibold text-foreground hover:bg-amber-100 dark:bg-surface"
            >
              {s.kind === 'upgrade' ? (
                <ArrowUpCircle className="size-3.5 text-amber-600" aria-hidden />
              ) : (
                <Plus className="size-3.5 text-amber-600" aria-hidden />
              )}
              <span className="text-left">{s.label}</span>
              {s.kind === 'addon' && <span className="text-text-secondary">+₹{s.price}</span>}
            </button>
          ))}
        </div>
      )}

      {dishes.length > 0 && (
        <ul className="-mx-1 flex gap-2 overflow-x-auto px-1 pb-1">
          {dishes.map((s) => (
            <li
              key={s.product.id}
              className={cn(
                'flex w-36 shrink-0 flex-col rounded-xl border bg-white p-2 dark:bg-surface',
                s.reason === 'target' ? 'border-2 border-success' : 'border-border',
              )}
            >
              <p
                className={cn(
                  'mb-1 line-clamp-2 min-h-[2rem] text-[11px] font-semibold leading-tight',
                  s.reason === 'target' ? 'text-success' : 'text-text-secondary',
                )}
              >
                {s.reason === 'target' && <Target className="mr-0.5 inline size-3" aria-hidden />}
                {s.label}
              </p>
              <span className="mb-1.5 grid h-16 place-items-center overflow-hidden rounded-lg bg-surface-muted">
                {s.product.imageUrl ? (
                  <img src={s.product.imageUrl} alt="" loading="lazy" className="size-full object-cover" />
                ) : (
                  <Utensils className="size-4 text-text-muted" aria-hidden />
                )}
              </span>
              <p className="truncate text-caption font-semibold text-foreground">{s.product.name}</p>
              {s.product.variant && <p className="truncate text-[11px] text-text-muted">{s.product.variant.name}</p>}
              <div className="mt-auto flex items-center justify-between pt-1">
                <span className="text-caption font-bold">₹{s.product.price}</span>
                <button
                  type="button"
                  onClick={() => onDish(s)}
                  aria-label={`Add ${s.product.name}`}
                  className="inline-flex items-center gap-0.5 rounded-full bg-primary px-2.5 py-1 text-[11px] font-bold text-primary-foreground"
                >
                  <Plus className="size-3" aria-hidden /> Add
                </button>
              </div>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
