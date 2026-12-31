import { useEffect, useMemo, useState } from 'react'
import { useSearchParams } from 'react-router-dom'
import { LayoutGrid, List, Package, Search } from 'lucide-react'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Stagger, StaggerItem } from '@/components/motion/Stagger'
import { ProductCard } from './ProductCard'
import { ProductListView } from './ProductListView'
import { ProductSheetTools } from './ProductSheetTools'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'
import { ProductForm } from './ProductForm'
import { PromotionForm } from './PromotionForm'
import { QuickOfferSheet } from './QuickOfferSheet'
import { MenuScanSheet } from './MenuScanSheet'
import { useBackSteps } from '@/hooks/useBackSteps'
import { useProgressiveReveal } from '@/hooks/useProgressiveReveal'
import { useProductCategories, useProducts, useProductActions } from '../hooks/useProducts'
import { usePromotions } from '../hooks/usePromotions'
import { toast } from '@/utils/toast'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import type { Product } from '../productTypes'
import { isPromotionOver, type Promotion } from '../promotionTypes'

type View = 'boxes' | 'list'
const VIEW_KEY = 'listee.productsView'

const FILTERS = [
  { id: 'all', label: 'All', test: () => true },
  { id: 'out', label: 'Sold out', test: (p: Product) => !p.inStock },
  { id: 'hidden', label: 'Hidden', test: (p: Product) => !p.isVisible },
  { id: 'photo', label: 'No photo', test: (p: Product) => !p.imageUrl },
  { id: 'veg', label: 'Veg', test: (p: Product) => p.foodType === 'veg' },
  { id: 'nonveg', label: 'Non-veg', test: (p: Product) => p.foodType === 'non_veg' || p.foodType === 'egg' },
] as const
type FilterId = (typeof FILTERS)[number]['id']

function loadView(): View {
  try {
    return localStorage.getItem(VIEW_KEY) === 'boxes' ? 'boxes' : 'list'
  } catch {
    return 'list'
  }
}

/** The chip for items without a category. */
const NO_CATEGORY = 'none'

/** Items tab of the menu (Phase 7.2a). */
export function ProductsPanel() {
  const { data, isLoading, isError, refetch } = useProducts()
  const { toggle } = useProductActions()
  const { data: promotions } = usePromotions()

  const [formOpen, setFormOpen] = useState(false)
  const [editing, setEditing] = useState<Product | null>(null)
  const [offerFor, setOfferFor] = useState<Product | null>(null)
  // "Add offer" opens the 3-tap sheet; its Advanced link opens the full form.
  const [quickFor, setQuickFor] = useState<Product | null>(null)
  const [editingPromo, setEditingPromo] = useState<Promotion | null>(null)
  const [scanOpen, setScanOpen] = useState(false)
  // ?add=1 and ?scan=1 (the Add button, Home, the AI sales manager) open the form or the scan.
  const [params, setParams] = useSearchParams()
  const add = params.has('add')
  const scan = params.has('scan')
  useEffect(() => {
    if (!add && !scan) return
    if (add) {
      setEditing(null)
      setFormOpen(true)
    } else setScanOpen(true)
    // A copy: changing `params` itself would look done before the link has moved.
    const next = new URLSearchParams(params)
    next.delete('add')
    next.delete('scan')
    setParams(next, { replace: true })
  }, [add, scan, params, setParams])
  // Back closes what is open over the list, the same as Cancel; the link is read first.
  useBackSteps(Number(formOpen || offerFor !== null || quickFor !== null || editingPromo !== null), () => {
    setFormOpen(false)
    setOfferFor(null)
    setQuickFor(null)
    setEditingPromo(null)
  }, add || scan)
  const [view, setViewState] = useState<View>(loadView)
  const setView = (v: View) => {
    setViewState(v)
    try {
      localStorage.setItem(VIEW_KEY, v)
    } catch {
      /* private mode */
    }
  }
  const [filter, setFilter] = useState<FilterId>('all')
  const [query, setQuery] = useState('')
  // null = every category.
  const [category, setCategory] = useState<string | null>(null)
  const { data: categories } = useProductCategories()

  const allProducts = useMemo(() => data ?? [], [data])
  const counts = useMemo(
    () => Object.fromEntries(FILTERS.map((f) => [f.id, allProducts.filter(f.test).length])) as Record<FilterId, number>,
    [allProducts],
  )
  // Only categories with items get a chip, in the order of the menu.
  const chips = useMemo(() => {
    const inCategory = (id: string | null) => allProducts.filter((p) => (p.categoryId ?? null) === id).length
    const list = (categories ?? []).map((c) => ({ id: c.id, name: c.name, count: inCategory(c.id) }))
    const loose = inCategory(null)
    return [...list, ...(loose ? [{ id: NO_CATEGORY, name: 'No category', count: loose }] : [])].filter((c) => c.count > 0)
  }, [allProducts, categories])
  // A chip that is gone (renamed, emptied) must not leave the list blank.
  const picked = chips.some((c) => c.id === category) ? category : null
  const products = useMemo(() => {
    const test = FILTERS.find((f) => f.id === filter)?.test ?? (() => true)
    const q = query.trim().toLowerCase()
    return allProducts.filter(
      (p) =>
        test(p) &&
        (picked === null || (p.categoryId ?? NO_CATEGORY) === picked) &&
        (!q || p.name.toLowerCase().includes(q) || (p.categoryName ?? '').toLowerCase().includes(q)),
    )
  }, [allProducts, filter, query, picked])
  const { visible, hasMore, sentinelRef } = useProgressiveReveal(products, 12)

  // The card's badges: one whole-dish promotion (the one running now first),
  // and every promotion that is for some sizes only.
  const promosByProduct = useMemo(() => {
    const map = new Map<string, Promotion[]>()
    for (const promo of promotions ?? []) {
      // An ended offer no longer blocks "Add offer" on the card.
      if (!promo.productId || isPromotionOver(promo)) continue
      const list = map.get(promo.productId) ?? []
      const whole = promo.variants?.length ? undefined : list.find((p) => !p.variants?.length)
      if (whole && (whole.isActiveNow || !promo.isActiveNow)) continue
      map.set(promo.productId, [...list.filter((p) => p !== whole), promo])
    }
    return map
  }, [promotions])

  const promoOpen = offerFor !== null || editingPromo !== null
  const promoProduct =
    offerFor ?? products.find((p) => p.id === editingPromo?.productId) ?? null

  function openEdit(product: Product) {
    setEditing(product)
    setFormOpen(true)
  }

  function toggleVisible(product: Product, value: boolean) {
    toggle.mutate(
      { id: product.id, field: 'is_visible', value },
      { onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic) },
    )
  }

  function toggleStock(product: Product, value: boolean) {
    // Counted stock at zero: back in stock means entering how many came in.
    if (value && product.stockQty === 0) {
      toast.info('Enter the new stock quantity')
      openEdit(product)
      return
    }
    toggle.mutate(
      { id: product.id, field: 'in_stock', value },
      {
        onSuccess: () => toast.success(value ? `${product.name} is back in stock` : `${product.name} marked sold out`),
        onError: (err) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic),
      },
    )
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading your menu" />
      </div>
    )
  }
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="space-y-4">
      {allProducts.length > 0 && (
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative min-w-[12rem] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" />
            <Input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search your menu"
              className="pl-9"
              aria-label="Search your menu"
            />
          </div>
          <div className="flex rounded-xl border border-border p-0.5" role="group" aria-label="View">
            {(
              [
                ['boxes', LayoutGrid, 'Boxes'],
                ['list', List, 'List'],
              ] as const
            ).map(([id, Icon, label]) => (
              <button
                key={id}
                type="button"
                onClick={() => setView(id)}
                aria-pressed={view === id}
                className={cn(
                  'flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium',
                  view === id ? 'bg-primary text-primary-foreground' : 'text-text-secondary hover:bg-surface-muted',
                )}
              >
                <Icon className="size-4" aria-hidden />
                {label}
              </button>
            ))}
          </div>
          {chips.length > 1 && (
            <div role="group" aria-label="Category" className="-mx-4 flex w-[calc(100%+2rem)] gap-2 overflow-x-auto px-4 py-0.5 [scrollbar-width:none] sm:mx-0 sm:w-full sm:flex-wrap sm:px-0 [&::-webkit-scrollbar]:hidden">
              {[{ id: null, name: 'All', count: allProducts.length }, ...chips].map((c) => (
                <button
                  key={c.id ?? 'all'}
                  type="button"
                  onClick={() => setCategory(c.id)}
                  aria-pressed={picked === c.id}
                  className={cn(
                    'inline-flex min-h-11 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-full border px-4 text-caption font-semibold outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary',
                    picked === c.id
                      ? 'border-primary bg-primary-soft text-primary'
                      : 'border-border-strong bg-surface text-foreground hover:border-primary',
                  )}
                >
                  {c.name} <span className="font-normal text-text-secondary">{c.count}</span>
                </button>
              ))}
            </div>
          )}
          <div className="flex w-full flex-wrap gap-1.5">
            {FILTERS.filter((f) => f.id === 'all' || counts[f.id] > 0).map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setFilter(f.id)}
                aria-pressed={filter === f.id}
                className={cn(
                  'rounded-full border px-3 py-1 text-xs font-medium',
                  filter === f.id
                    ? 'border-primary bg-primary/10 text-primary'
                    : 'border-border text-text-secondary hover:bg-surface-muted',
                )}
              >
                {f.label} <span className="text-text-muted">{counts[f.id]}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {allProducts.length > 0 && products.length === 0 ? (
        <p className="rounded-2xl bg-surface-muted p-6 text-center text-sm text-text-secondary">
          Nothing matches. <button type="button" className="font-semibold text-primary" onClick={() => { setFilter('all'); setQuery(''); setCategory(null) }}>Show all</button>
        </p>
      ) : products.length === 0 ? (
        <EmptyState
          icon={<Package className="size-7" />}
          title="Your menu is empty"
          description="Take a photo of your printed menu and the AI fills it in for you, or add items one by one."
          actionLabel="Scan menu with AI"
          onAction={() => setScanOpen(true)}
        />
      ) : view === 'list' ? (
        <ProductListView
          products={products}
          onEdit={openEdit}
          onToggleVisible={toggleVisible}
          onToggleStock={toggleStock}
          busy={toggle.isPending}
        />
      ) : (
        <>
          <Stagger className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
            {visible.map((product) => (
              <StaggerItem key={product.id}>
                <ProductCard
                  product={product}
                  onEdit={openEdit}
                  onToggleVisible={toggleVisible}
                  onToggleStock={toggleStock}
                  onSmartOffer={setQuickFor}
                  promotions={promosByProduct.get(product.id)}
                  onEditOffer={setEditingPromo}
                  busy={toggle.isPending}
                />
              </StaggerItem>
            ))}
          </Stagger>
          {hasMore && (
            <div ref={sentinelRef} className="flex justify-center py-6">
              <Spinner size={22} label="Loading more items" />
            </div>
          )}
        </>
      )}

      {/* The menu as a file: to change many prices at once, or to print. */}
      <div className="flex flex-wrap items-center gap-2 border-t border-border pt-4">
        <ProductSheetTools />
      </div>

      <ProductForm open={formOpen} onOpenChange={setFormOpen} product={editing} />

      <MenuScanSheet open={scanOpen} onOpenChange={setScanOpen} />

      <QuickOfferSheet
        product={quickFor}
        onOpenChange={(open) => !open && setQuickFor(null)}
        onAdvanced={(product) => {
          setQuickFor(null)
          setOfferFor(product)
        }}
      />

      <PromotionForm
        open={promoOpen}
        onOpenChange={(open) => {
          if (!open) {
            setOfferFor(null)
            setEditingPromo(null)
          }
        }}
        promotion={editingPromo}
        product={promoProduct}
      />
    </div>
  )
}
