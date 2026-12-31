import { forwardRef, useEffect, useImperativeHandle, useMemo, useRef, useState, type ReactNode } from 'react'
import { Flame, Image as ImageIcon, LayoutGrid, Layers, Rows3, Search, Star, X } from 'lucide-react'
import { sizePrice } from '@/features/owner/sizes'
import type { Product, ProductCategory } from '@/features/owner/productTypes'
import type { Combo } from '@/features/owner/comboTypes'
import { cn } from '@/utils/cn'
import { score, splitQty } from './menuSearch'

/** One line going on the bill. */
export interface PickedLine {
  type: 'product' | 'combo'
  id: string
  name: string
  unitPrice: number
  imageUrl: string | null
  variant?: string
  addons?: string[]
  quantity: number
}

export interface MenuPickerHandle {
  focusSearch: () => void
}

type View = 'list' | 'tiles' | 'pictures'
// A new key when the list became the look everyone starts with.
const VIEW_KEY = 'listee.pos.menuLook'

/** A mouse and keyboard here: on a phone, focusing the search opens the keyboard over the menu. */
const hasKeyboard = () => typeof window !== 'undefined' && !!window.matchMedia?.('(pointer: fine)').matches

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

type Entry =
  | { kind: 'product'; key: string; product: Product; section: string }
  | { kind: 'combo'; key: string; combo: Combo; section: string }

const ALL = '__all'
const POPULAR = '__popular'
const COMBOS = '__combos'
const FAV = '__fav'

interface MenuPickerProps {
  products: Product[]
  combos?: Combo[]
  categories?: ProductCategory[]
  /** How many of this dish are on the bill already. */
  qtyOf: (type: 'product' | 'combo', id: string) => number
  /** Straight onto the bill (no add-ons to choose). */
  onPick: (line: PickedLine) => void
  /** The dish needs its size or add-ons chosen first. */
  onOptions: (product: Product, quantity: number, variant?: string) => void
  /** Smaller, for a dialog. */
  compact?: boolean
  autoFocus?: boolean
  className?: string
  /** Star a dish for the counter (shown first, under Favourites). */
  onFavourite?: (product: Product, on: boolean) => void
  /** The page's own item box, in place of the menu's search. */
  searchBar?: ReactNode
  /** No "All items" section: one section at a time. */
  noAll?: boolean
}

/**
 * The menu at the counter, made for big menus and fast hands:
 * - sections down the side (Alt+1…9, Alt+↑/↓ or PageUp/PageDown), with counts;
 * - search that finds by the start of any word or the initials, across every
 *   section ("/" or F2 to jump in; "2*pan" adds two);
 * - ↑/↓ to move, Enter to add, Esc to clear;
 * - sizes right on the dish, one tap each.
 */
export const MenuPicker = forwardRef<MenuPickerHandle, MenuPickerProps>(function MenuPicker(
  { products, combos = [], categories, qtyOf, onPick, onOptions, compact, autoFocus, className, onFavourite, searchBar, noAll },
  ref,
) {
  const searchRef = useRef<HTMLInputElement>(null)
  const listRef = useRef<HTMLDivElement>(null)
  const [query, setQuery] = useState('')
  const [section, setSection] = useState(ALL)
  const [cursor, setCursor] = useState(0)
  const [view, setView] = useState<View>(() => {
    const saved = typeof localStorage !== 'undefined' ? localStorage.getItem(VIEW_KEY) : null
    return saved === 'list' || saved === 'tiles' || saved === 'pictures' ? saved : 'list'
  })

  useImperativeHandle(ref, () => ({ focusSearch: () => hasKeyboard() && searchRef.current?.focus() }), [])
  useEffect(() => {
    // Not on a phone: the keyboard would cover the menu.
    if (autoFocus && hasKeyboard()) searchRef.current?.focus()
  }, [autoFocus])

  function pickView(v: View) {
    setView(v)
    localStorage.setItem(VIEW_KEY, v)
  }

  const sellable = useMemo(() => products.filter((p) => p.isVisible && p.inStock), [products])
  const liveCombos = useMemo(() => combos.filter((c) => c.isVisible && c.isActiveNow), [combos])

  // Sections in the shop's own order (Products → sections), then any others.
  const sections = useMemo(() => {
    const order = new Map((categories ?? []).map((c) => [c.name, c.position]))
    const counts = new Map<string, number>()
    for (const p of sellable) {
      const s = p.categoryName ?? 'Other'
      counts.set(s, (counts.get(s) ?? 0) + 1)
    }
    return [...counts.entries()]
      .sort((a, b) => (order.get(a[0]) ?? 9999) - (order.get(b[0]) ?? 9999) || a[0].localeCompare(b[0]))
      .map(([name, count]) => ({ key: name, label: name, count }))
  }, [sellable, categories])

  const popularCount = sellable.filter((p) => p.isBestseller || p.isTodaysSpecial || p.isRecommended).length
  const favCount = sellable.filter((p) => p.posFavourite).length
  // Open on Favourites the first time there are any.
  const favOpened = useRef(false)
  useEffect(() => {
    if (favCount > 0 && !favOpened.current) {
      favOpened.current = true
      setSection((s) => (s === ALL ? FAV : s))
    }
  }, [favCount])
  // Without "All items": start on Favourites, else the first section.
  useEffect(() => {
    if (!noAll || section !== ALL) return
    const first = favCount ? FAV : liveCombos.length ? COMBOS : sections[0]?.key
    if (first) setSection(first)
  }, [noAll, section, favCount, liveCombos.length, sections])
  const rail = [
    ...(favCount || onFavourite ? [{ key: FAV, label: 'Favourites', count: favCount }] : []),
    ...(noAll ? [] : [{ key: ALL, label: 'All items', count: sellable.length + liveCombos.length }]),
    ...(popularCount ? [{ key: POPULAR, label: 'Popular', count: popularCount }] : []),
    ...(liveCombos.length ? [{ key: COMBOS, label: 'Combos', count: liveCombos.length }] : []),
    ...sections,
  ]

  const { qty: typedQty, text } = splitQty(query)
  const q = text.trim().toLowerCase()

  // What shows, in the order the keys move through it.
  const entries = useMemo<Entry[]>(() => {
    const productEntry = (p: Product): Entry => ({ kind: 'product', key: `p-${p.id}`, product: p, section: p.categoryName ?? 'Other' })
    const comboEntry = (c: Combo): Entry => ({ kind: 'combo', key: `c-${c.id}`, combo: c, section: 'Combos' })
    if (q) {
      // Searching looks everywhere, best match first.
      return [
        ...liveCombos.map((c) => ({ e: comboEntry(c), s: score(c.name, 'combo', q) })),
        ...sellable.map((p) => ({
          e: productEntry(p),
          s: Math.max(score(p.name, p.categoryName ?? '', q), ...p.variants.map((v) => score(`${p.name} ${v.name}`, '', q) - 5)),
        })),
      ]
        .filter((x) => x.s > 0)
        .sort((a, b) => b.s - a.s)
        .slice(0, 60)
        .map((x) => x.e)
    }
    if (section === COMBOS) return liveCombos.map(comboEntry)
    if (section === FAV) return sellable.filter((p) => p.posFavourite).map(productEntry)
    if (section === POPULAR) return sellable.filter((p) => p.isBestseller || p.isTodaysSpecial || p.isRecommended).map(productEntry)
    if (section === ALL) {
      const bySection = new Map<string, Product[]>()
      for (const p of sellable) {
        const s = p.categoryName ?? 'Other'
        bySection.set(s, [...(bySection.get(s) ?? []), p])
      }
      return [...liveCombos.map(comboEntry), ...sections.flatMap((s) => (bySection.get(s.key) ?? []).map(productEntry))]
    }
    return sellable.filter((p) => (p.categoryName ?? 'Other') === section).map(productEntry)
  }, [q, section, sellable, liveCombos, sections])

  useEffect(() => setCursor(0), [q, section])
  useEffect(() => {
    listRef.current?.querySelector<HTMLElement>(`[data-cursor="true"]`)?.scrollIntoView({ block: 'nearest' })
  }, [cursor])

  function pickEntry(e: Entry, qty: number, variant?: string) {
    if (e.kind === 'combo') {
      onPick({ type: 'combo', id: e.combo.id, name: e.combo.name, unitPrice: e.combo.comboPrice, imageUrl: e.combo.imageUrl, quantity: qty })
      return
    }
    const p = e.product
    const v = variant ? p.variants.find((x) => x.id === variant) : p.variants.length === 1 ? p.variants[0] : undefined
    if (p.addons.length > 0 || (p.variants.length > 1 && !v)) {
      onOptions(p, qty, v?.id)
      return
    }
    onPick({
      type: 'product',
      id: p.id,
      name: v ? `${p.name} (${v.name})` : p.name,
      unitPrice: v ? sizePrice(v) : (p.effectivePrice ?? p.sellingPrice),
      imageUrl: p.imageUrl,
      variant: v?.id,
      quantity: qty,
    })
  }

  function moveSection(by: number) {
    const i = rail.findIndex((r) => r.key === section)
    const next = rail[(i + by + rail.length) % rail.length]
    setSection(next.key)
    setQuery('')
  }

  function onKeyDown(e: React.KeyboardEvent) {
    // Alt+1…9: a section; Alt+0: everything.
    if (e.altKey && /^Digit\d$/.test(e.code)) {
      const n = Number(e.code.slice(5))
      const target = n === 0 ? rail[0] : rail[n]
      if (target) {
        e.preventDefault()
        setSection(target.key)
        setQuery('')
      }
      return
    }
    if ((e.altKey && e.key === 'ArrowDown') || e.key === 'PageDown') {
      e.preventDefault()
      moveSection(1)
      return
    }
    if ((e.altKey && e.key === 'ArrowUp') || e.key === 'PageUp') {
      e.preventDefault()
      moveSection(-1)
    }
  }

  function onSearchKey(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.altKey || e.ctrlKey || e.metaKey) return
    const grid = listRef.current ? getComputedStyle(listRef.current).gridTemplateColumns : 'none'
    const cols = view === 'list' || grid === 'none' ? 1 : grid.split(' ').length
    if (e.key === 'ArrowDown') {
      e.preventDefault()
      setCursor((c) => Math.min(entries.length - 1, c + (view === 'list' ? 1 : cols)))
    } else if (e.key === 'ArrowUp') {
      e.preventDefault()
      setCursor((c) => Math.max(0, c - (view === 'list' ? 1 : cols)))
    } else if (e.key === 'ArrowRight' && view !== 'list' && query === '') {
      e.preventDefault()
      setCursor((c) => Math.min(entries.length - 1, c + 1))
    } else if (e.key === 'ArrowLeft' && view !== 'list' && query === '') {
      e.preventDefault()
      setCursor((c) => Math.max(0, c - 1))
    } else if (e.key === 'Enter') {
      const hit = entries[cursor]
      if (!hit) return
      e.preventDefault()
      pickEntry(hit, typedQty)
      setQuery('')
    } else if (e.key === 'Escape' && query) {
      e.preventDefault()
      e.stopPropagation()
      setQuery('')
    }
  }

  const railItem = (r: (typeof rail)[number], i: number, vertical: boolean) => (
    <button
      key={r.key}
      type="button"
      onClick={() => {
        setSection(r.key)
        setQuery('')
        if (hasKeyboard()) searchRef.current?.focus()
      }}
      aria-pressed={section === r.key && !q}
      className={cn(
        'flex items-center gap-2 text-left font-semibold transition-colors',
        vertical
          ? 'w-full rounded-xl px-3 py-2 text-caption'
          : 'shrink-0 rounded-full border px-3 py-1.5 text-small',
        section === r.key && !q
          ? vertical
            ? 'bg-primary text-primary-foreground'
            : 'border-primary bg-primary text-primary-foreground'
          : vertical
            ? 'text-foreground hover:bg-surface-muted'
            : 'border-border bg-surface text-text-secondary',
      )}
    >
      {r.key === FAV && <Star className="size-3.5 shrink-0 fill-current" aria-hidden />}
      {r.key === POPULAR && <Flame className="size-3.5 shrink-0" aria-hidden />}
      {r.key === COMBOS && <Layers className="size-3.5 shrink-0" aria-hidden />}
      <span className={cn('min-w-0', vertical && 'flex-1 truncate')}>{r.label}</span>
      <span className={cn('tabular-nums', section === r.key && !q ? 'opacity-80' : 'text-text-muted', !vertical && 'text-[0.7rem]')}>{r.count}</span>
      {vertical && i <= 9 && (
        <kbd className={cn('hidden rounded px-1 text-[0.65rem] 2xl:inline', section === r.key && !q ? 'bg-white/20' : 'bg-surface-muted text-text-muted')}>
          Alt+{i}
        </kbd>
      )}
    </button>
  )

  return (
    <div className={cn('flex min-h-0 min-w-0 gap-3', className)} onKeyDown={onKeyDown}>
      {/* Sections down the side on a wide screen. */}
      <nav
        aria-label="Menu sections"
        className={cn('scroll-grab hidden w-48 shrink-0 flex-col 2xl:w-56 gap-0.5 rounded-2xl border border-border bg-surface p-1.5', compact ? 'md:flex' : 'lg:flex')}
      >
        {rail.map((r, i) => railItem(r, i, true))}
      </nav>

      <div className="flex min-h-0 min-w-0 flex-1 flex-col gap-2">
        <div className="flex items-center gap-2">
          {searchBar}
          <div className={cn('relative min-w-0 flex-1', searchBar && 'hidden')}>
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
            <input
              ref={searchRef}
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={onSearchKey}
              placeholder="Search dish…  ( / or F2 )"
              aria-label="Search the menu"
              autoComplete="off"
              spellCheck={false}
              className="h-11 w-full rounded-xl border border-border bg-surface pl-9 pr-24 text-body outline-none focus:border-primary focus:ring-2 focus:ring-primary/20"
            />
            <span className="absolute right-2 top-1/2 flex -translate-y-1/2 items-center gap-1">
              {typedQty > 1 && <span className="rounded-full bg-primary px-2 py-0.5 text-small font-bold text-primary-foreground">×{typedQty}</span>}
              {query && (
                <button type="button" aria-label="Clear search" onClick={() => setQuery('')} className="grid size-7 place-items-center rounded-full text-text-muted hover:bg-surface-muted">
                  <X className="size-4" />
                </button>
              )}
            </span>
          </div>
          <div className="flex shrink-0 rounded-xl border border-border bg-surface p-0.5" role="group" aria-label="How the menu looks">
            {(
              [
                ['list', Rows3, 'List'],
                ['tiles', LayoutGrid, 'Tiles'],
                ['pictures', ImageIcon, 'Pictures'],
              ] as const
            ).map(([v, Icon, label]) => (
              <button
                key={v}
                type="button"
                title={label}
                aria-label={label}
                aria-pressed={view === v}
                onClick={() => pickView(v)}
                className={cn('grid size-9 place-items-center rounded-lg', view === v ? 'bg-primary text-primary-foreground' : 'text-text-muted hover:bg-surface-muted')}
              >
                <Icon className="size-4" />
              </button>
            ))}
          </div>
        </div>

        {/* Sections as a strip on a narrow screen. */}
        <div className={cn('flex gap-1.5 overflow-x-auto pb-1 [scrollbar-width:none]', compact ? 'md:hidden' : 'lg:hidden')}>
          {rail.map((r, i) => railItem(r, i, false))}
        </div>

        {q && (
          <p className="text-small text-text-muted">
            {entries.length ? `${entries.length} found · ↑↓ to move, Enter to add` : 'Nothing matches. Try the first letters of each word, like "cp" for Cheese Pizza.'}
          </p>
        )}

        <div
          ref={listRef}
          className={cn(
            // As tall as its boxes, up to the room there is: a short section must not stretch them.
            'scroll-grab min-h-0 flex-initial pr-1',
            view === 'list'
              ? // Two dishes side by side where there is room; the lines between come from each row.
                'grid auto-rows-max grid-cols-[repeat(auto-fill,minmax(min(100%,19rem),1fr))] content-start gap-px rounded-2xl border border-border bg-surface'
              : cn(
                  'grid content-start gap-2',
                  // One height for every box (no section headers in between), never less
                  // than the content: a long name must not push the price out of its box.
                  q || section !== ALL ? 'auto-rows-[minmax(max-content,1fr)]' : 'auto-rows-max',
                  view === 'pictures' ? 'grid-cols-[repeat(auto-fill,minmax(8.5rem,1fr))]' : 'grid-cols-[repeat(auto-fill,minmax(11rem,1fr))]',
                ),
          )}
        >
          {entries.map((e, i) => {
            const header = !q && section === ALL && (i === 0 || entries[i - 1].section !== e.section)
            return (
              <MenuEntry
                key={e.key}
                entry={e}
                view={view}
                active={i === cursor}
                header={header ? e.section : null}
                qty={e.kind === 'combo' ? qtyOf('combo', e.combo.id) : qtyOf('product', e.product.id)}
                onFavourite={onFavourite && e.kind === 'product' ? () => onFavourite(e.product, !e.product.posFavourite) : undefined}
                onPick={(variant) => {
                  setCursor(i)
                  pickEntry(e, typedQty, variant)
                  if (query) setQuery('')
                  if (hasKeyboard()) searchRef.current?.focus()
                }}
              />
            )
          })}
          {entries.length === 0 && !q && (
            <p className="col-span-full py-10 text-center text-caption text-text-secondary">
              {section === FAV
                ? 'No favourites yet. Tap the ☆ on any dish to keep it here for quick billing.'
                : 'No items in this section.'}
            </p>
          )}
        </div>
      </div>
    </div>
  )
})

function FoodDot({ type }: { type: Product['foodType'] }) {
  if (!type) return null
  const color = type === 'veg' ? 'border-emerald-600 bg-emerald-600' : type === 'egg' ? 'border-amber-500 bg-amber-500' : 'border-rose-600 bg-rose-600'
  return (
    <span className={cn('inline-grid size-3 shrink-0 place-items-center rounded-[3px] border bg-transparent', color.split(' ')[0])} title={type.replace('_', '-')}>
      <span className={cn('size-1.5 rounded-full', color.split(' ')[1])} />
    </span>
  )
}

function MenuEntry({
  entry,
  view,
  active,
  header,
  qty,
  onPick,
  onFavourite,
}: {
  entry: Entry
  view: View
  active: boolean
  header: string | null
  qty: number
  onPick: (variant?: string) => void
  onFavourite?: () => void
}) {
  const fav = entry.kind === 'product' && entry.product.posFavourite
  const star = onFavourite ? (
    <button
      type="button"
      title={fav ? 'Remove from favourites' : 'Add to favourites'}
      aria-label={fav ? 'Remove from favourites' : 'Add to favourites'}
      aria-pressed={fav}
      onClick={(e) => {
        e.stopPropagation()
        onFavourite()
      }}
      className={cn('grid size-7 shrink-0 place-items-center rounded-full hover:bg-amber-100', fav ? 'text-amber-500' : 'text-text-muted/60')}
    >
      <Star className={cn('size-4', fav && 'fill-current')} />
    </button>
  ) : null
  const isCombo = entry.kind === 'combo'
  const name = isCombo ? entry.combo.name : entry.product.name
  const image = isCombo ? (entry.combo.imageUrl ?? entry.combo.items.find((i) => i.imageUrl)?.imageUrl ?? null) : entry.product.imageUrl
  const variants = isCombo ? [] : entry.product.variants
  const price = isCombo ? entry.combo.comboPrice : variants.length ? Math.min(...variants.map(sizePrice)) : (entry.product.effectivePrice ?? entry.product.sellingPrice)
  const hasAddons = !isCombo && entry.product.addons.length > 0
  const tag = isCombo ? 'Combo' : entry.product.isBestseller ? 'Bestseller' : entry.product.isTodaysSpecial ? 'Special' : null

  const headerEl = header ? (
    <p className={cn('sticky top-0 z-10 bg-background/95 px-1 pb-1 pt-2 text-small font-extrabold uppercase tracking-wide text-text-muted backdrop-blur', 'col-span-full', view === 'list' && 'bg-surface px-3')}>
      {header}
    </p>
  ) : null

  // Sizes as their own buttons: one tap adds that size.
  const sizeButtons = variants.length > 1 && (
    <span className="flex flex-wrap gap-1" onClick={(e) => e.stopPropagation()}>
      {variants.map((v) => (
        <button
          key={v.id}
          type="button"
          onClick={() => onPick(v.id)}
          className="rounded-lg border border-border bg-surface px-2 py-1 text-small font-semibold text-foreground hover:border-primary hover:bg-primary-soft hover:text-primary"
        >
          {v.name} <span className="font-bold">{money(sizePrice(v))}</span>
        </button>
      ))}
    </span>
  )

  const qtyBadge = qty > 0 && (
    <span className="grid min-w-6 place-items-center rounded-full bg-primary px-1.5 text-caption font-extrabold text-primary-foreground">{qty}</span>
  )

  if (view === 'list') {
    return (
      <>
        {headerEl}
        <div
          role="button"
          tabIndex={-1}
          data-cursor={active}
          onClick={() => onPick()}
          className={cn('flex min-h-12 cursor-pointer items-center gap-3 px-3 py-1.5 shadow-[0_1px_0_0_var(--border)] hover:bg-surface-muted', active && 'bg-primary-soft ring-2 ring-inset ring-primary', qty > 0 && !active && 'bg-primary/5')}
        >
          {!isCombo && <FoodDot type={entry.product.foodType} />}
          <span className="min-w-0 flex-1">
            <span className="line-clamp-2 text-caption font-semibold leading-snug text-foreground">
              {name}
              {tag && <span className="ml-1.5 rounded bg-amber-100 px-1 text-[0.65rem] font-bold text-amber-800">{tag}</span>}
              {hasAddons && <span className="ml-1.5 text-[0.65rem] font-semibold text-text-muted">+ add-ons</span>}
            </span>
            {sizeButtons && <span className="mt-1 block">{sizeButtons}</span>}
          </span>
          {!sizeButtons && <span className="text-caption font-extrabold tabular-nums">{money(price)}</span>}
          {qtyBadge}
          {star}
        </div>
      </>
    )
  }

  if (view === 'pictures') {
    return (
      <>
        {headerEl}
        <div
          role="button"
          tabIndex={-1}
          data-cursor={active}
          onClick={() => onPick()}
          className={cn(
            'relative flex h-full cursor-pointer flex-col overflow-hidden rounded-2xl border bg-surface text-left transition-transform active:scale-[0.98]',
            active ? 'ring-2 ring-primary' : '',
            qty > 0 ? 'border-2 border-primary' : 'border-border',
          )}
        >
          {image ? (
            <img src={image} alt="" loading="lazy" className="aspect-[4/3] w-full object-cover" />
          ) : (
            <span className="grid aspect-[4/3] w-full place-items-center bg-surface-muted text-title font-bold text-text-muted">{name.charAt(0)}</span>
          )}
          {tag && <span className="absolute left-2 top-2 rounded bg-amber-100 px-1.5 text-[0.65rem] font-bold text-amber-800">{tag}</span>}
          {qty > 0 && <span className="absolute right-2 top-2">{qtyBadge}</span>}
          <span className="space-y-1 p-2">
            <span className="flex items-start gap-1.5">
              {!isCombo && <span className="mt-1"><FoodDot type={entry.product.foodType} /></span>}
              <span className="flex-1 break-words text-small font-semibold leading-snug text-foreground">{name}</span>
              {star}
            </span>
            {sizeButtons || <span className="block text-caption font-extrabold">{money(price)}</span>}
          </span>
        </div>
      </>
    )
  }

  // Tiles: dense cards, a small picture, sizes right there.
  return (
    <>
      {headerEl}
      <div
        role="button"
        tabIndex={-1}
        data-cursor={active}
        onClick={() => onPick()}
        className={cn(
          'flex h-full min-h-[4.25rem] cursor-pointer gap-2 rounded-xl border bg-surface p-2 text-left transition-colors hover:border-primary/60',
          qty > 0 ? 'border-primary bg-primary/5' : 'border-border',
          active && 'ring-2 ring-primary',
        )}
      >
        {image ? (
          <img src={image} alt="" loading="lazy" className="size-10 shrink-0 rounded-lg object-cover" />
        ) : (
          <span className="grid size-10 shrink-0 place-items-center rounded-lg bg-surface-muted text-body font-bold text-text-muted">{name.charAt(0)}</span>
        )}
        <span className="min-w-0 flex-1 space-y-1">
          <span className="flex items-start gap-1.5">
            {!isCombo && <span className="mt-1"><FoodDot type={entry.product.foodType} /></span>}
            <span className="flex-1 break-words text-small font-semibold leading-snug text-foreground">{name}</span>
            {qtyBadge}
            {star}
          </span>
          {sizeButtons || (
            <span className="flex items-center gap-1.5 text-caption">
              <span className="font-extrabold">{money(price)}</span>
              {tag && <span className="rounded bg-amber-100 px-1 text-[0.65rem] font-bold text-amber-800">{tag}</span>}
              {hasAddons && <span className="text-[0.65rem] font-semibold text-text-muted">+ add-ons</span>}
            </span>
          )}
        </span>
      </div>
    </>
  )
}
