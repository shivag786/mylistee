import { useEffect, useRef, useState, type FormEvent, type KeyboardEvent } from 'react'
import { useSearchParams } from 'react-router-dom'
import { Reorder, useDragControls } from 'framer-motion'
import { GripVertical, Pencil, Tags, Trash2 } from 'lucide-react'
import { ConfirmationDialog } from '@/components/feedback/ConfirmationDialog'
import { EmptyState } from '@/components/feedback/EmptyState'
import { ErrorState } from '@/components/feedback/ErrorState'
import { Spinner } from '@/components/feedback/Spinner'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { MESSAGES } from '@/constants/messages'
import { ApiError } from '@/types/api'
import { toast } from '@/utils/toast'
import { useProductCategories, useProductCategoryActions } from '../hooks/useProducts'
import type { ProductCategory } from '../productTypes'

/** The server's limit for a category name. */
const NAME_MAX = 80

const plain = (name: string) => name.trim().replace(/\s+/g, ' ').toLowerCase()
const fail = (err: unknown) => toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)

/** Categories tab of the menu: add, rename, put in order, delete (the items stay). */
export function CategoriesPanel() {
  const { data, isLoading, isError, refetch } = useProductCategories()
  const { create, rename, remove, reorder } = useProductCategoryActions()
  const [name, setName] = useState('')
  const [error, setError] = useState('')
  const [list, setList] = useState<ProductCategory[]>([])
  const [deleting, setDeleting] = useState<ProductCategory | null>(null)
  const input = useRef<HTMLInputElement>(null)

  // ?new=1 (from the Add button) goes straight to the name box.
  const [params, setParams] = useSearchParams()
  const isNew = params.has('new')
  useEffect(() => {
    if (!isNew || isLoading) return
    input.current?.focus()
    const next = new URLSearchParams(params)
    next.delete('new')
    setParams(next, { replace: true })
  }, [isNew, isLoading, params, setParams])

  useEffect(() => {
    if (data) setList(data)
  }, [data])

  const taken = (value: string, except?: string) => list.some((c) => c.id !== except && plain(c.name) === plain(value))

  async function add(e: FormEvent) {
    e.preventDefault()
    const value = name.trim()
    if (!value) return setError('Write a name first.')
    if (taken(value)) return setError(`You already have ${value}.`)
    try {
      await create.mutateAsync(value)
      setName('')
      setError('')
      toast.success(`${value} added`)
      input.current?.focus()
    } catch (err) {
      fail(err)
    }
  }

  function saveOrder(next: ProductCategory[]) {
    const order = next.map((c) => c.id)
    if (order.join() === data?.map((c) => c.id).join()) return
    reorder.mutate(order, {
      onError: (err) => {
        if (data) setList(data)
        fail(err)
      },
    })
  }

  function move(id: string, by: number) {
    const from = list.findIndex((c) => c.id === id)
    const to = from + by
    if (from < 0 || to < 0 || to >= list.length) return
    const next = [...list]
    next.splice(to, 0, ...next.splice(from, 1))
    setList(next)
    saveOrder(next)
  }

  if (isLoading) {
    return (
      <div className="flex min-h-[40dvh] items-center justify-center">
        <Spinner size={32} label="Loading categories" />
      </div>
    )
  }
  if (isError) return <ErrorState onRetry={() => void refetch()} />

  return (
    <div className="grid items-start gap-5 md:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
      <Card>
        <form onSubmit={(e) => void add(e)} className="space-y-3">
          <div className="space-y-1.5">
            <Label htmlFor="new-category">New category</Label>
            <Input
              ref={input}
              id="new-category"
              value={name}
              onChange={(e) => {
                setName(e.target.value)
                setError('')
              }}
              maxLength={NAME_MAX}
              placeholder="e.g. Cold drinks"
              aria-invalid={Boolean(error)}
            />
            {error && <p className="text-caption text-destructive">{error}</p>}
          </div>
          <Button type="submit" fullWidth isLoading={create.isPending}>
            Add category
          </Button>
        </form>
      </Card>

      {list.length === 0 ? (
        <EmptyState icon={<Tags className="size-7" />} title="No categories yet" description="Put items under headings like Cakes, Momos or Drinks, so customers find them fast." />
      ) : (
        <div className="space-y-3">
          <Card padding="none" className="overflow-hidden py-1">
            <Reorder.Group axis="y" values={list} onReorder={setList} aria-label="Categories in the order of your menu">
              {list.map((c) => (
                <CategoryRow
                  key={c.id}
                  category={c}
                  onDrop={() => saveOrder(list)}
                  onMove={(by) => move(c.id, by)}
                  onDelete={() => setDeleting(c)}
                  onRename={async (value) => {
                    if (taken(value, c.id)) {
                      toast.error(`You already have ${value}.`)
                      return false
                    }
                    try {
                      await rename.mutateAsync({ id: c.id, name: value })
                      return true
                    } catch (err) {
                      fail(err)
                      return false
                    }
                  }}
                />
              ))}
            </Reorder.Group>
          </Card>
          <p className="px-1 text-caption text-text-secondary">
            Hold the dots and drag to change the order on your menu. If you delete a category, its items stay.
          </p>
        </div>
      )}

      <ConfirmationDialog
        open={deleting !== null}
        onOpenChange={(open) => !open && setDeleting(null)}
        title={`Delete ${deleting?.name ?? ''}?`}
        description="Its items stay on your menu, without a category."
        confirmLabel="Delete category"
        destructive
        isLoading={remove.isPending}
        onConfirm={() => {
          if (!deleting) return
          remove.mutate(deleting.id, {
            onSuccess: () => {
              toast.success(`${deleting.name} deleted`)
              setDeleting(null)
            },
            onError: fail,
          })
        }}
      />
    </div>
  )
}

interface CategoryRowProps {
  category: ProductCategory
  onDrop: () => void
  onMove: (by: number) => void
  onDelete: () => void
  /** Resolves to false when the name could not be saved. */
  onRename: (name: string) => Promise<boolean>
}

function CategoryRow({ category, onDrop, onMove, onDelete, onRename }: CategoryRowProps) {
  const controls = useDragControls()
  const [editing, setEditing] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const count = category.productCount ?? 0
  const icon = 'grid size-11 shrink-0 place-items-center rounded-xl text-text-secondary outline-none hover:bg-surface-muted focus-visible:ring-2 focus-visible:ring-primary'

  function onHandleKey(e: KeyboardEvent) {
    if (e.key !== 'ArrowUp' && e.key !== 'ArrowDown') return
    e.preventDefault()
    onMove(e.key === 'ArrowUp' ? -1 : 1)
  }

  async function save(e: FormEvent) {
    e.preventDefault()
    const value = editing?.trim() ?? ''
    if (!value || value === category.name) return setEditing(null)
    setSaving(true)
    if (await onRename(value)) setEditing(null)
    setSaving(false)
  }

  return (
    <Reorder.Item
      value={category}
      dragListener={false}
      dragControls={controls}
      onDragEnd={onDrop}
      whileDrag={{ scale: 1.01, boxShadow: '0 12px 32px rgba(0,0,0,0.15)' }}
      className="flex min-h-16 items-center gap-1 border-t border-border bg-surface px-1.5 first:border-t-0"
    >
      <button
        type="button"
        onPointerDown={(e) => controls.start(e)}
        onKeyDown={onHandleKey}
        aria-label={`Move ${category.name}. Use the up and down arrow keys.`}
        className={`${icon} cursor-grab touch-none active:cursor-grabbing`}
      >
        <GripVertical className="size-5.5" aria-hidden />
      </button>
      {editing === null ? (
        <>
          <span className="min-w-0 flex-1 py-2">
            <span className="block break-words font-semibold text-foreground">{category.name}</span>
            <span className="block text-caption text-text-secondary">{count === 1 ? '1 item' : `${count} items`}</span>
          </span>
          <button type="button" onClick={() => setEditing(category.name)} aria-label={`Rename ${category.name}`} className={icon}>
            <Pencil className="size-5" aria-hidden />
          </button>
          <button type="button" onClick={onDelete} aria-label={`Delete ${category.name}`} className={icon}>
            <Trash2 className="size-5" aria-hidden />
          </button>
        </>
      ) : (
        <form onSubmit={(e) => void save(e)} className="flex min-w-0 flex-1 items-center gap-2 py-2 pr-1.5">
          <Input
            autoFocus
            value={editing}
            onChange={(e) => setEditing(e.target.value)}
            onKeyDown={(e) => e.key === 'Escape' && setEditing(null)}
            maxLength={NAME_MAX}
            aria-label={`New name for ${category.name}`}
            className="h-11 min-w-0 flex-1"
          />
          <Button type="submit" size="md" isLoading={saving}>
            Save
          </Button>
        </form>
      )}
    </Reorder.Item>
  )
}
