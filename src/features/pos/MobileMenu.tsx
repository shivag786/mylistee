import { useMemo, useRef, useState } from 'react'
import { Minus, Plus, Search, UtensilsCrossed, X } from 'lucide-react'
import { sizePrice } from '@/features/owner/sizes'
import type { Product, ProductCategory } from '@/features/owner/productTypes'
import type { Combo } from '@/features/owner/comboTypes'
import { cn } from '@/utils/cn'
import type { PickedLine } from './MenuPicker'
import { score, splitQty } from './menuSearch'

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

type Tile =
  { kind: 'combo'; key: string; combo: Combo } | { kind: 'product'; key: string; product: Product }

/**
 * A new bill on a phone or tablet, the way the Listee Business app does it:
 * one search box (name, first letters, or "3*name"), every dish as a box
 * with Add / − qty +, sections down the page, and a floating "Menu" button
 * that opens one section. After a dish is added the search empties, ready
 * for the next one.
 */
export function MobileMenu({
  products,
  combos,
  categories,
  qtyOf,
  onAdd,
  onMinus,
  onOptions,
}: {
  products: Product[]
  combos: Combo[]
  categories?: ProductCategory[]
  qtyOf: (type: 'product' | 'combo', id: string) => number
  onAdd: (line: PickedLine) => void
  /** One less of this dish on the bill. */
  onMinus: (type: 'product' | 'combo', id: string) => void
  /** The dish needs its size or add-ons chosen first. */
  onOptions: (product: Product, quantity: number, variant?: string) => void
}) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState<string | null>(null)
  const [menuOpen, setMenuOpen] = useState(false)
  const searchRef = useRef<HTMLInputElement>(null)
  const topRef = useRef<HTMLDivElement>(null)

  const sellable = useMemo(() => products.filter((p) => p.isVisible && p.inStock), [products])
  const liveCombos = useMemo(() => combos.filter((c) => c.isVisible && c.isActiveNow), [combos])
  const { qty: typedQty, text } = splitQty(query)
  const q = text.trim().toLowerCase()

  // Sections in the shop's menu order, combos first.
  const sections = useMemo(() => {
    const order = new Map((categories ?? []).map((c) => [c.name, c.position]))
    const groups = new Map<string, Tile[]>()
    for (const p of sellable) {
      const name = p.categoryName ?? 'Other'
      if (!groups.has(name)) groups.set(name, [])
      groups.get(name)!.push({ kind: 'product', key: `p-${p.id}`, product: p })
    }
    const list = [...groups.entries()]
      .sort((a, b) => (order.get(a[0]) ?? 999) - (order.get(b[0]) ?? 999))
      .map(([name, tiles]) => ({ name, tiles }))
    if (liveCombos.length) {
      list.unshift({
        name: 'Combos',
        tiles: liveCombos.map((c) => ({ kind: 'combo' as const, key: `c-${c.id}`, combo: c })),
      })
    }
    return list
  }, [sellable, liveCombos, categories])

  // A search looks through every section, best match first.
  const matches = useMemo<Tile[]>(() => {
    if (!q) return []
    return [
      ...liveCombos.map((c) => ({
        s: score(c.name, 'combo', q),
        t: { kind: 'combo' as const, key: `c-${c.id}`, combo: c },
      })),
      ...sellable.map((p) => ({
        s: Math.max(
          score(p.name, p.categoryName ?? '', q),
          ...p.variants.map((v) => score(`${p.name} ${v.name}`, '', q) - 5),
        ),
        t: { kind: 'product' as const, key: `p-${p.id}`, product: p },
      })),
    ]
      .filter((x) => x.s > 0)
      .sort((a, b) => b.s - a.s)
      .slice(0, 40)
      .map((x) => x.t)
  }, [q, sellable, liveCombos])

  /** Adds one tile (or the typed "3*" of it); a search then empties for the next dish. */
  function addTile(t: Tile, fromSearch: boolean) {
    const quantity = fromSearch ? typedQty : 1
    if (t.kind === 'combo') {
      onAdd({
        type: 'combo',
        id: t.combo.id,
        name: t.combo.name,
        unitPrice: t.combo.comboPrice,
        imageUrl: t.combo.imageUrl,
        quantity,
      })
    } else {
      const p = t.product
      const v = p.variants.length === 1 ? p.variants[0] : undefined
      if (p.addons.length > 0 || (p.variants.length > 1 && !v)) {
        onOptions(p, quantity, v?.id)
      } else {
        onAdd({
          type: 'product',
          id: p.id,
          name: v ? `${p.name} (${v.name})` : p.name,
          unitPrice: v ? sizePrice(v) : (p.effectivePrice ?? p.sellingPrice),
          imageUrl: p.imageUrl,
          variant: v?.id,
          quantity,
        })
      }
    }
    if (fromSearch) {
      setQuery('')
      searchRef.current?.focus()
    }
  }

  function pickSection(name: string | null) {
    setOpen(name)
    setMenuOpen(false)
    setQuery('')
    topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' })
  }

  const shownSections = q ? [] : open ? sections.filter((s) => s.name === open) : sections
  const total = sections.reduce((n, s) => n + s.tiles.length, 0)

  return (
    <div className="space-y-3">
      {/* Search stays at the top while the menu scrolls. */}
      <div
        ref={topRef}
        className="sticky top-16 z-20 -mx-1 scroll-mt-20 bg-background/95 px-1 pb-2 pt-1 backdrop-blur"
      >
        <div className="relative">
          <Search
            className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted"
            aria-hidden
          />
          <input
            ref={searchRef}
            type="text"
            enterKeyHint="done"
            autoComplete="off"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter' && matches[0]) {
                e.preventDefault()
                addTile(matches[0], true)
              }
            }}
            placeholder="Find: name, first letters, or 3*name"
            aria-label="Find a dish"
            className="h-12 w-full rounded-2xl border border-border bg-surface pl-11 pr-11 text-body font-medium text-foreground shadow-soft outline-none placeholder:text-text-muted focus:border-primary"
          />
          {query && (
            <button
              type="button"
              aria-label="Clear the search"
              onClick={() => {
                setQuery('')
                searchRef.current?.focus()
              }}
              className="absolute right-2 top-1/2 grid size-9 -translate-y-1/2 place-items-center rounded-full text-text-muted hover:bg-surface-muted"
            >
              <X className="size-5" />
            </button>
          )}
        </div>
        {q && typedQty > 1 && (
          <p className="mt-1 px-1 text-small font-semibold text-primary">
            Tap a dish to add {typedQty} of it
          </p>
        )}
      </div>

      {q ? (
        matches.length ? (
          <Section name="Best matches" count={matches.length}>
            {matches.map((t) => (
              <DishTile
                key={t.key}
                tile={t}
                quantity={qtyOf(t.kind, t.kind === 'combo' ? t.combo.id : t.product.id)}
                onAdd={() => addTile(t, true)}
                onMinus={() => onMinus(t.kind, t.kind === 'combo' ? t.combo.id : t.product.id)}
              />
            ))}
          </Section>
        ) : (
          <p className="rounded-2xl border border-border bg-surface px-5 py-8 text-center text-body text-text-secondary">
            No item matches. Try another name.
          </p>
        )
      ) : total === 0 ? (
        <p className="rounded-2xl border border-border bg-surface px-5 py-8 text-center text-body text-text-secondary">
          Nothing in stock to sell. Add items or put them back in stock from Products.
        </p>
      ) : (
        shownSections.map((s) => (
          <Section
            key={s.name}
            name={s.name}
            count={s.tiles.length}
            onShowAll={open ? () => pickSection(null) : undefined}
          >
            {s.tiles.map((t) => (
              <DishTile
                key={t.key}
                tile={t}
                quantity={qtyOf(t.kind, t.kind === 'combo' ? t.combo.id : t.product.id)}
                onAdd={() => addTile(t, false)}
                onMinus={() => onMinus(t.kind, t.kind === 'combo' ? t.combo.id : t.product.id)}
              />
            ))}
          </Section>
        ))
      )}

      {/* Floating "Menu": every section, tap one to open just that. */}
      {!q && sections.length > 1 && (
        <>
          {menuOpen && (
            <button
              type="button"
              aria-label="Close the menu"
              className="fixed inset-0 z-40 bg-black/30"
              onClick={() => setMenuOpen(false)}
            />
          )}
          <div className="fixed bottom-[calc(9.5rem+env(safe-area-inset-bottom))] right-4 z-40 flex flex-col items-end gap-2">
            {menuOpen && (
              <ul className="max-h-[55dvh] w-64 overflow-y-auto rounded-2xl border border-border bg-surface p-1.5 shadow-floating">
                {[
                  { name: '', label: 'All items', count: total },
                  ...sections.map((s) => ({ name: s.name, label: s.name, count: s.tiles.length })),
                ].map((s) => {
                  const active = (open ?? '') === s.name
                  return (
                    <li key={s.label}>
                      <button
                        type="button"
                        onClick={() => pickSection(s.name || null)}
                        className={cn(
                          'flex w-full items-center gap-2 rounded-xl px-3 py-2.5 text-left text-body',
                          active
                            ? 'bg-primary-soft font-bold text-primary'
                            : 'font-semibold hover:bg-surface-muted',
                        )}
                      >
                        <span className="min-w-0 flex-1 truncate">{s.label}</span>
                        <span className="text-small font-bold text-text-muted">{s.count}</span>
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
            <button
              type="button"
              onClick={() => setMenuOpen((o) => !o)}
              aria-expanded={menuOpen}
              className="inline-flex h-12 max-w-[11rem] items-center gap-2 rounded-full bg-foreground px-5 text-body font-extrabold text-background shadow-floating active:scale-95"
            >
              <UtensilsCrossed className="size-5 shrink-0" aria-hidden />
              <span className="truncate">{open ?? 'Menu'}</span>
            </button>
          </div>
        </>
      )}
    </div>
  )
}

function Section({
  name,
  count,
  onShowAll,
  children,
}: {
  name: string
  count: number
  onShowAll?: () => void
  children: React.ReactNode
}) {
  return (
    <section className="space-y-2">
      <div className="flex items-baseline gap-2 px-0.5 pt-1">
        <h2 className="min-w-0 flex-1 truncate text-body font-extrabold text-foreground">
          {name} <span className="font-semibold text-text-muted">· {count}</span>
        </h2>
        {onShowAll && (
          <button type="button" onClick={onShowAll} className="text-caption font-bold text-primary">
            Show all
          </button>
        )}
      </div>
      <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 md:grid-cols-4">{children}</div>
    </section>
  )
}

function DishTile({
  tile,
  quantity,
  onAdd,
  onMinus,
}: {
  tile: Tile
  quantity: number
  onAdd: () => void
  onMinus: () => void
}) {
  const picked = quantity > 0
  let title: string
  let price: number
  let from = false
  let sizes: string
  let food: Product['foodType'] = null
  if (tile.kind === 'combo') {
    title = tile.combo.name
    price = tile.combo.comboPrice
    sizes = tile.combo.items.map((i) => `${i.quantity} × ${i.name ?? ''}`).join(' + ')
  } else {
    const p = tile.product
    title = p.name
    food = p.foodType
    price = p.variants.length
      ? Math.min(...p.variants.map(sizePrice))
      : (p.effectivePrice ?? p.sellingPrice)
    from = p.variants.length > 1
    sizes = p.variants.map((v) => v.name).join(' / ')
  }

  return (
    <div
      role="button"
      tabIndex={0}
      onClick={onAdd}
      onKeyDown={(e) => e.key === 'Enter' && onAdd()}
      className={cn(
        'flex min-h-[7.5rem] cursor-pointer select-none flex-col justify-between rounded-2xl border bg-surface p-3 transition active:scale-[0.98]',
        picked ? 'border-2 border-emerald-600 bg-emerald-50/60' : 'border-border',
      )}
    >
      <div className="flex items-start gap-1.5">
        {food && <FoodMark type={food} />}
        <div className="min-w-0 flex-1">
          {tile.kind === 'combo' && (
            <span className="mb-0.5 inline-block rounded-full bg-amber-100 px-2 text-[11px] font-bold text-amber-700">
              Combo
            </span>
          )}
          <p
            className={cn(
              'break-words text-body font-semibold leading-snug text-foreground',
              tile.kind === 'combo' ? 'line-clamp-1' : 'line-clamp-2',
            )}
          >
            {title}
          </p>
          {sizes && <p className="truncate text-small text-text-muted">{sizes}</p>}
        </div>
      </div>
      <div className="mt-2 flex items-center gap-2">
        <span className="min-w-0 flex-1 truncate text-body font-extrabold tabular-nums">
          {from ? 'from ' : ''}
          {money(price)}
        </span>
        {picked ? (
          <span
            className="flex h-9 items-center rounded-xl bg-emerald-600 text-white"
            onClick={(e) => e.stopPropagation()}
          >
            <button
              type="button"
              aria-label={`One less ${title}`}
              onClick={onMinus}
              className="grid h-9 w-8 place-items-center"
            >
              <Minus className="size-4" />
            </button>
            <span className="min-w-[1.25rem] text-center text-body font-extrabold">{quantity}</span>
            <button
              type="button"
              aria-label={`One more ${title}`}
              onClick={onAdd}
              className="grid h-9 w-8 place-items-center"
            >
              <Plus className="size-4" />
            </button>
          </span>
        ) : (
          <span className="inline-flex h-9 items-center rounded-xl border-[1.5px] border-emerald-600 px-3.5 text-caption font-bold text-emerald-700">
            Add
          </span>
        )}
      </div>
    </div>
  )
}

function FoodMark({ type }: { type: NonNullable<Product['foodType']> }) {
  const color = type === 'veg' ? 'emerald' : type === 'egg' ? 'amber' : 'rose'
  return (
    <span
      className={cn(
        'mt-1 grid size-3.5 shrink-0 place-items-center rounded-sm border-[1.5px]',
        color === 'emerald'
          ? 'border-emerald-600'
          : color === 'amber'
            ? 'border-amber-500'
            : 'border-rose-600',
      )}
      aria-label={type === 'veg' ? 'Veg' : type === 'egg' ? 'Egg' : 'Non-veg'}
    >
      <span
        className={cn(
          'size-1.5 rounded-full',
          color === 'emerald'
            ? 'bg-emerald-600'
            : color === 'amber'
              ? 'bg-amber-500'
              : 'bg-rose-600',
        )}
      />
    </span>
  )
}
