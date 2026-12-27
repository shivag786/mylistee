import { useEffect, useMemo, useState, type ReactNode } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowDown, ArrowUp, Eye, EyeOff, FolderClosed, GripVertical, Lock, Plus, RotateCcw, Store, Trash2 } from 'lucide-react'
import { Card } from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Spinner } from '@/components/feedback/Spinner'
import { ErrorState } from '@/components/feedback/ErrorState'
import { apiClient } from '@/services/apiClient'
import { OWNER_NAV } from '@/features/owner/ownerNav'
import {
  ALWAYS_SHOWN,
  completeOwnerMenu,
  defaultOwnerMenu,
  type OwnerMenuLayout,
  type OwnerMenuLayoutGroup,
  type OwnerMenuSet,
  type OwnerMenuState,
} from '@/features/owner/ownerMenuLayout'
import { MENU_TEMPLATES, menuTemplate } from '@/features/owner/menuTemplates'
import { useCategories } from '@/features/owner/hooks/useOwner'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'

const KEY = ['admin', 'owner-menu-layout'] as const
/** The menu for every shop (no category menu). */
const ALL = 'all'

/** The saved layout with every menu completed (all pages placed). */
function completeDoc(layout: OwnerMenuLayout | null | undefined): Required<OwnerMenuLayout> {
  return {
    groups: completeOwnerMenu(layout?.groups?.length ? { groups: layout.groups } : null).groups,
    sets: (layout?.sets ?? []).map((s) => ({ ...s, groups: completeOwnerMenu({ groups: s.groups }).groups })),
  }
}
const PAGES = new Map(OWNER_NAV.map((i) => [i.to, i]))

const STATES: { value: OwnerMenuState; label: string; icon: typeof Eye; on: string }[] = [
  { value: 'show', label: 'Show', icon: Eye, on: 'bg-success text-success-foreground' },
  { value: 'more', label: 'More tools', icon: FolderClosed, on: 'bg-primary text-primary-foreground' },
  { value: 'lock', label: 'Lock', icon: Lock, on: 'bg-warning text-warning-foreground' },
  { value: 'hide', label: 'Hide', icon: EyeOff, on: 'bg-destructive text-destructive-foreground' },
]

type Drag = { kind: 'item'; to: string } | { kind: 'group'; id: string } | null

function move<T>(list: T[], from: number, to: number): T[] {
  const next = [...list]
  const [x] = next.splice(from, 1)
  next.splice(Math.max(0, Math.min(to, next.length)), 0, x)
  return next
}

/**
 * Menu position — the vendor web sidebar exactly as vendors see it. Drag pages
 * and headings up and down, drop a page under another heading, and set each
 * page to Show, More tools (one folded line at the end), Lock (shown with a
 * lock, does not open) or Hide.
 */
export function AdminMenuPositionPage() {
  const qc = useQueryClient()
  const query = useQuery({
    queryKey: KEY,
    queryFn: () => apiClient.get<{ layout: OwnerMenuLayout | null }>('admin/owner-menu-layout'),
  })
  const save = useMutation({
    mutationFn: (layout: OwnerMenuLayout) => apiClient.put<{ layout: OwnerMenuLayout | null }>('admin/owner-menu-layout', layout),
    onSuccess: (data) => {
      qc.setQueryData(KEY, data)
      void qc.invalidateQueries({ queryKey: ['app', 'config'] })
    },
  })

  const [doc, setDoc] = useState<Required<OwnerMenuLayout> | null>(null)
  const [active, setActive] = useState<string>(ALL)
  const [drag, setDrag] = useState<Drag>(null)
  const [over, setOver] = useState<string | null>(null)
  const { data: categories } = useCategories()

  const saved = useMemo(() => (query.data ? completeDoc(query.data.layout) : null), [query.data])
  useEffect(() => {
    if (saved) setDoc(saved)
  }, [saved])

  if (query.isLoading || (!doc && !query.isError)) {
    return (
      <div className="flex min-h-[50dvh] items-center justify-center">
        <Spinner size={32} label="Loading menu" />
      </div>
    )
  }
  if (query.isError || !doc) return <ErrorState onRetry={() => void query.refetch()} />

  const dirty = JSON.stringify(doc) !== JSON.stringify(saved)
  const set: OwnerMenuSet | undefined = doc.sets.find((s) => s.id === active)
  const groups = set ? set.groups : doc.groups
  const catName = new Map((categories ?? []).map((c) => [c.slug, c.name]))
  const setOf = new Map(doc.sets.flatMap((s) => s.categories.map((c) => [c, s] as const)))

  function update(next: OwnerMenuLayoutGroup[]) {
    setDoc((d) =>
      d && (set ? { ...d, sets: d.sets.map((s) => (s.id === set.id ? { ...s, groups: next } : s)) } : { ...d, groups: next }),
    )
  }

  function patchSet(patch: Partial<OwnerMenuSet>) {
    if (!set) return
    setDoc((d) => d && { ...d, sets: d.sets.map((s) => (s.id === set.id ? { ...s, ...patch } : s)) })
  }

  function addSet() {
    let n = doc!.sets.length + 1
    while (doc!.sets.some((s) => s.id === `cat-${n}`)) n++
    const id = `cat-${n}`
    setDoc((d) => d && { ...d, sets: [...d.sets, { id, name: 'New category menu', categories: [], groups: defaultOwnerMenu().groups }] })
    setActive(id)
  }

  function removeSet() {
    if (!set) return
    setDoc((d) => d && { ...d, sets: d.sets.filter((s) => s.id !== set.id) })
    setActive(ALL)
  }

  function toggleCategory(slug: string) {
    if (!set) return
    const on = set.categories.includes(slug)
    patchSet({ categories: on ? set.categories.filter((c) => c !== slug) : [...set.categories, slug] })
  }

  function findItem(to: string): [number, number] {
    for (let g = 0; g < groups.length; g++) {
      const i = groups[g].items.findIndex((x) => x.to === to)
      if (i >= 0) return [g, i]
    }
    return [-1, -1]
  }

  /** Put page `to` into group `gIndex` at position `at` (end when omitted). */
  function placeItem(to: string, gIndex: number, at?: number) {
    const [fg, fi] = findItem(to)
    if (fg < 0) return
    const item = groups[fg].items[fi]
    const next = groups.map((g) => ({ ...g, items: g.items.filter((x) => x.to !== to) }))
    let pos = at ?? next[gIndex].items.length
    if (fg === gIndex && at !== undefined && fi < at) pos -= 1
    next[gIndex].items.splice(Math.max(0, pos), 0, item)
    update(next)
  }

  function setState(to: string, state: OwnerMenuState) {
    update(groups.map((g) => ({ ...g, items: g.items.map((x) => (x.to === to ? { ...x, state } : x)) })))
  }

  function addGroup() {
    let n = groups.length + 1
    while (groups.some((g) => g.id === `custom-${n}`)) n++
    update([...groups, { id: `custom-${n}`, title: 'New heading', items: [] }])
  }

  function onDrop(gIndex: number, at?: number) {
    if (drag?.kind === 'item') placeItem(drag.to, gIndex, at)
    if (drag?.kind === 'group') {
      const from = groups.findIndex((g) => g.id === drag.id)
      if (from >= 0 && from !== gIndex) update(move(groups, from, gIndex))
    }
    setDrag(null)
    setOver(null)
  }

  function submit(layout: Required<OwnerMenuLayout>, done: string) {
    save
      .mutateAsync(layout)
      .then(() => toast.success(done))
      .catch((e) => toast.error(e instanceof Error ? e.message : 'Could not save the menu.'))
  }

  const counts: Record<OwnerMenuState, number> = { show: 0, more: 0, lock: 0, hide: 0 }
  groups.forEach((g) => g.items.forEach((i) => counts[i.state]++))

  return (
    <div className="space-y-4 pb-24">
      <header className="space-y-1">
        <h1 className="text-title font-bold text-foreground">Menu position</h1>
        <p className="text-caption text-text-secondary">
          The business sidebar on the vendor website, as vendors see it. Drag a page up or down, or onto another
          heading to put it there. <b>Show</b> = normal, <b>More tools</b> = in the folded “More tools” line at the end,{' '}
          <b>Lock</b> = shown with a lock and does not open,{' '}
          <b>Hide</b> = not in the menu and the page is closed. Vendor web only; the app is not changed. Pages turned
          off in Owner menu stay off.
        </p>
        <p className="text-caption text-text-secondary">
          A page next to Dashboard (the top block) is a daily page: it stands in the sidebar and first in More. Home, New
          bill, Orders, Menu, Shop profile and Settings always stay. A page a shop already works with, like a khata with
          dues, stays in that shop’s menu too.
        </p>
        <p className="text-small text-text-muted">
          {counts.show} shown · {counts.more} in More tools · {counts.lock} locked · {counts.hide} hidden
        </p>
      </header>

      {/* Which menu is being arranged: every shop, or shops of some categories. */}
      <Card elevation="soft" padding="md" className="space-y-3">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-small font-bold uppercase tracking-wider text-text-muted">Menu for</span>
          {[{ id: ALL, name: 'All other shops', categories: [] as string[] }, ...doc.sets].map((s) => (
            <button
              key={s.id}
              type="button"
              onClick={() => setActive(s.id)}
              aria-pressed={active === s.id}
              className={cn(
                'flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-caption font-semibold',
                active === s.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border text-text-secondary hover:bg-surface-muted',
              )}
            >
              <Store className="size-3.5" aria-hidden />
              {s.name}
              {s.id !== ALL && <span className="opacity-70">({s.categories.length})</span>}
            </button>
          ))}
          <Button variant="outline" size="sm" leftIcon={<Plus className="size-4" />} onClick={addSet}>
            Category menu
          </Button>
        </div>

        {set ? (
          <div className="space-y-3 border-t border-border pt-3">
            <div className="flex flex-wrap items-center gap-2">
              <input
                value={set.name}
                onChange={(e) => patchSet({ name: e.target.value.slice(0, 40) })}
                aria-label="Menu name"
                placeholder="e.g. Restaurants"
                className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-surface px-3 text-caption font-semibold text-foreground outline-none focus:border-primary"
              />
              <Button variant="ghost" size="sm" leftIcon={<Trash2 className="size-4" />} onClick={removeSet}>
                Delete this menu
              </Button>
            </div>
            <div>
              <p className="pb-1.5 text-small text-text-secondary">
                Shops of these categories get this menu (tick one or many). A category can be in one menu only.
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(categories ?? []).map((c) => {
                  const owner = setOf.get(c.slug)
                  const mine = set.categories.includes(c.slug)
                  const elsewhere = !!owner && owner.id !== set.id
                  return (
                    <button
                      key={c.slug}
                      type="button"
                      disabled={elsewhere}
                      onClick={() => toggleCategory(c.slug)}
                      aria-pressed={mine}
                      title={elsewhere ? `In “${owner!.name}”` : undefined}
                      className={cn(
                        'rounded-full border px-2.5 py-1 text-small font-medium disabled:cursor-not-allowed disabled:opacity-40',
                        mine ? 'border-primary bg-primary/10 text-primary' : 'border-border text-text-secondary hover:bg-surface-muted',
                      )}
                    >
                      {mine ? '✓ ' : ''}
                      {c.name}
                      {elsewhere ? ` · ${owner!.name}` : ''}
                    </button>
                  )
                })}
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-small text-text-secondary">Start from:</span>
              {MENU_TEMPLATES.map((t) => (
                <Button key={t.id} variant="outline" size="sm" onClick={() => update(menuTemplate(t.id))}>
                  {t.label}
                </Button>
              ))}
            </div>
          </div>
        ) : (
          <p className="border-t border-border pt-3 text-small text-text-secondary">
            Shops whose category has no category menu get this one.
            {doc.sets.length > 0 &&
              ` Category menus: ${doc.sets
                .map((s) => `${s.name} (${s.categories.map((c) => catName.get(c) ?? c).join(', ') || 'no category yet'})`)
                .join(' · ')}.`}
          </p>
        )}
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_260px]">
        <div className="min-w-0 space-y-3">
          {groups.map((group, g) => (
            <Card
              key={group.id}
              elevation="soft"
              padding="none"
              onDragOver={(e) => {
                if (!drag) return
                e.preventDefault()
                setOver(`g:${group.id}`)
              }}
              onDrop={(e) => {
                e.preventDefault()
                onDrop(g)
              }}
              className={cn('overflow-hidden transition-shadow', over === `g:${group.id}` && 'ring-2 ring-primary')}
            >
              <div className="flex items-center gap-2 border-b border-border bg-surface-muted px-3 py-2">
                <span
                  draggable
                  onDragStart={(e) => {
                    e.dataTransfer.effectAllowed = 'move'
                    setDrag({ kind: 'group', id: group.id })
                  }}
                  onDragEnd={() => {
                    setDrag(null)
                    setOver(null)
                  }}
                  className="cursor-grab text-text-muted active:cursor-grabbing"
                  title="Drag heading"
                >
                  <GripVertical className="size-5" aria-hidden />
                </span>
                <input
                  value={group.title}
                  onChange={(e) =>
                    update(groups.map((x, i) => (i === g ? { ...x, title: e.target.value.slice(0, 40) } : x)))
                  }
                  placeholder="No heading (top block)"
                  aria-label="Heading"
                  className="h-9 min-w-0 flex-1 rounded-lg border border-transparent bg-transparent px-2 text-caption font-bold uppercase tracking-wider text-foreground outline-none placeholder:normal-case placeholder:font-normal placeholder:tracking-normal placeholder:text-text-muted hover:border-border focus:border-primary focus:bg-surface"
                />
                <IconBtn label="Heading up" disabled={g === 0} onClick={() => update(move(groups, g, g - 1))}>
                  <ArrowUp className="size-4" />
                </IconBtn>
                <IconBtn label="Heading down" disabled={g === groups.length - 1} onClick={() => update(move(groups, g, g + 1))}>
                  <ArrowDown className="size-4" />
                </IconBtn>
                <IconBtn
                  label={group.items.length ? 'Move its pages out first' : 'Delete heading'}
                  disabled={group.items.length > 0}
                  onClick={() => update(groups.filter((_, i) => i !== g))}
                >
                  <Trash2 className="size-4" />
                </IconBtn>
              </div>

              <ul className="divide-y divide-border">
                {group.items.length === 0 && (
                  <li className="px-4 py-5 text-center text-caption text-text-muted">Drop a page here</li>
                )}
                {group.items.map((item, i) => {
                  const page = PAGES.get(item.to)
                  if (!page) return null
                  const Icon = page.icon
                  const fixed = ALWAYS_SHOWN.includes(item.to)
                  return (
                    <li
                      key={item.to}
                      draggable
                      onDragStart={(e) => {
                        e.stopPropagation()
                        e.dataTransfer.effectAllowed = 'move'
                        setDrag({ kind: 'item', to: item.to })
                      }}
                      onDragEnd={() => {
                        setDrag(null)
                        setOver(null)
                      }}
                      onDragOver={(e) => {
                        if (drag?.kind !== 'item') return
                        e.preventDefault()
                        e.stopPropagation()
                        setOver(`i:${item.to}`)
                      }}
                      onDrop={(e) => {
                        e.preventDefault()
                        e.stopPropagation()
                        onDrop(g, i)
                      }}
                      className={cn(
                        'flex flex-wrap items-center gap-x-3 gap-y-2 bg-surface px-3 py-2.5',
                        over === `i:${item.to}` && 'border-t-2 border-t-primary',
                        drag?.kind === 'item' && drag.to === item.to && 'opacity-40',
                        item.state === 'hide' && 'bg-surface-muted',
                      )}
                    >
                      <span className="flex min-w-0 flex-1 items-center gap-2">
                        <GripVertical className="size-4 shrink-0 cursor-grab text-text-muted" aria-hidden />
                        <Icon className={cn('size-5 shrink-0', item.state === 'show' ? 'text-primary' : 'text-text-muted')} aria-hidden />
                        <span className="min-w-0">
                          <span className={cn('block truncate font-medium text-foreground', item.state === 'hide' && 'line-through opacity-60')}>
                            {page.label}
                          </span>
                          <span className="block truncate text-small text-text-muted">{item.to}</span>
                        </span>
                      </span>

                      <span className="flex items-center gap-1">
                        <IconBtn label="Up" disabled={i === 0} onClick={() => placeItem(item.to, g, i - 1)}>
                          <ArrowUp className="size-4" />
                        </IconBtn>
                        <IconBtn label="Down" disabled={i === group.items.length - 1} onClick={() => placeItem(item.to, g, i + 2)}>
                          <ArrowDown className="size-4" />
                        </IconBtn>
                        <select
                          value={group.id}
                          onChange={(e) => placeItem(item.to, groups.findIndex((x) => x.id === e.target.value))}
                          aria-label={`Heading for ${page.label}`}
                          className="h-8 max-w-36 rounded-lg border border-border bg-surface px-2 text-small text-foreground"
                        >
                          {groups.map((x) => (
                            <option key={x.id} value={x.id}>
                              {x.title || 'Top (no heading)'}
                            </option>
                          ))}
                        </select>
                        <span className="flex overflow-hidden rounded-lg border border-border" role="radiogroup" aria-label={`${page.label} state`}>
                          {STATES.map(({ value, label, icon: SIcon, on }) => (
                            <button
                              key={value}
                              type="button"
                              role="radio"
                              aria-checked={item.state === value}
                              disabled={fixed && value !== 'show'}
                              title={fixed && value !== 'show' ? 'Every shop needs this page' : label}
                              onClick={() => setState(item.to, value)}
                              className={cn(
                                'flex h-8 items-center gap-1 px-2 text-small font-semibold transition-colors disabled:cursor-not-allowed disabled:opacity-40',
                                item.state === value ? on : 'bg-surface text-text-secondary hover:bg-surface-muted',
                              )}
                            >
                              <SIcon className="size-3.5" aria-hidden />
                              <span className="hidden sm:inline">{label}</span>
                            </button>
                          ))}
                        </span>
                      </span>
                    </li>
                  )
                })}
              </ul>
            </Card>
          ))}

          <Button variant="outline" size="sm" leftIcon={<Plus className="size-4" />} onClick={addGroup}>
            Add heading
          </Button>
        </div>

        {/* What vendors will see */}
        <aside className="hidden lg:block">
          <Card elevation="soft" padding="md" className="sticky top-20 space-y-1">
            <p className="pb-1 text-small font-bold uppercase tracking-wider text-text-muted">Vendor sees</p>
            {groups.map((group) => {
              const shown = group.items.filter((i) => (i.state === 'show' || i.state === 'lock') && PAGES.has(i.to))
              if (!shown.length) return null
              return (
                <div key={group.id} className="pb-1">
                  {group.title && (
                    <p className="pt-2 text-[10px] font-bold uppercase tracking-wider text-text-muted">{group.title}</p>
                  )}
                  {shown.map((i) => {
                    const page = PAGES.get(i.to)!
                    const Icon = page.icon
                    return (
                      <p key={i.to} className={cn('flex items-center gap-2 py-1 text-small text-foreground', i.state === 'lock' && 'opacity-50')}>
                        <Icon className="size-4 shrink-0" aria-hidden />
                        <span className="flex-1 truncate">{page.label}</span>
                        {i.state === 'lock' && <Lock className="size-3" aria-hidden />}
                      </p>
                    )
                  })}
                </div>
              )
            })}
            {counts.more > 0 && (
              <p className="flex items-center gap-2 border-t border-border pt-3 text-small font-semibold text-foreground">
                <FolderClosed className="size-4 shrink-0" aria-hidden /> More tools ({counts.more})
              </p>
            )}
          </Card>
        </aside>
      </div>

      <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-surface/95 backdrop-blur lg:left-64">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center justify-end gap-2 px-4 py-3">
          <span className="mr-auto text-caption text-text-secondary">{dirty ? 'Unsaved changes' : 'All saved'}</span>
          <Button
            variant="ghost"
            size="sm"
            leftIcon={<RotateCcw className="size-4" />}
            disabled={save.isPending}
            onClick={() => update(defaultOwnerMenu().groups)}
          >
            Reset this menu
          </Button>
          <Button variant="outline" size="sm" disabled={!dirty || save.isPending} onClick={() => saved && setDoc(saved)}>
            Undo changes
          </Button>
          <Button size="sm" isLoading={save.isPending} disabled={!dirty} onClick={() => submit(doc, 'Menu saved. Vendors see it on their next page load.')}>
            Save menu
          </Button>
        </div>
      </div>
    </div>
  )
}

function IconBtn({ label, disabled, onClick, children }: { label: string; disabled?: boolean; onClick: () => void; children: ReactNode }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="grid size-8 place-items-center rounded-lg text-text-secondary transition-colors hover:bg-surface-muted hover:text-foreground disabled:pointer-events-none disabled:opacity-30"
    >
      {children}
    </button>
  )
}
