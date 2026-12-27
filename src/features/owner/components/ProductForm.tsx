import { useEffect, useRef, useState, type ReactNode } from 'react'
import { AnimatePresence, motion, useReducedMotion } from 'framer-motion'
import { BadgePercent, Camera, ChevronDown, CircleCheck, Layers, ListPlus, NotebookText, Tags } from 'lucide-react'
import { ImageCropField } from '@/components/forms/ImageCropField'
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetFooter,
  SheetHeader,
  SheetTitle,
} from '@/components/ui/sheet'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Label } from '@/components/ui/label'
import { Textarea } from '@/components/ui/textarea'
import { Switch } from '@/components/ui/switch'
import { useIsMobile } from '@/hooks/useIsMobile'
import { FeeBreakdown } from './FeeBreakdown'
import { FoodTypePicker } from './FoodTypePicker'
import { ProductCategorySelect } from './ProductCategorySelect'
import { DiscountField } from './ProductEssentials'
import { OptionRowsEditor } from './OptionRowsEditor'
import {
  applyDiscount,
  PRODUCT_PHOTO_OUTPUT,
  filledOptions,
  newOptionRow,
  pricing,
  validateEssentials,
  type OptionRow,
  type ProductEssentialsErrors,
  type ProductEssentialsValue,
} from '../productEssentials'
import { useProductActions } from '../hooks/useProducts'
import { toast } from '@/utils/toast'
import { cn } from '@/utils/cn'
import { ApiError } from '@/types/api'
import { MESSAGES } from '@/constants/messages'
import type { Product, ProductFormValues } from '../productTypes'

interface ProductFormProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  product: Product | null
}

interface MoreState {
  description: string
  ingredients: string
  prepMinutes: string
  availableFrom: string
  availableTo: string
  isTodaysSpecial: boolean
  isBestseller: boolean
  isRecommended: boolean
  inStock: boolean
  /** Units in stock; blank = not counted. */
  stockQty: string
  isVisible: boolean
}

type Panel = 'discount' | 'sizes' | 'addons' | 'details' | 'tags'

function initialEssentials(product: Product | null): ProductEssentialsValue {
  // An older product's MRP shows as a ₹-off discount, so nothing is lost on edit.
  const legacyOff =
    !product?.discount && product?.mrp != null && product.mrp > product.sellingPrice
      ? { type: 'flat' as const, value: Math.round((product.mrp - product.sellingPrice) * 100) / 100 }
      : null
  const listPrice = product ? (product.discount || legacyOff ? (product.mrp ?? product.sellingPrice) : product.sellingPrice) : null
  return {
    image: null,
    name: product?.name ?? '',
    price: listPrice != null ? String(listPrice) : '',
    discount: product?.discount ?? legacyOff,
    foodType: product?.foodType ?? null,
    section: { id: product?.categoryId ?? null, name: null },
  }
}

function initialMore(product: Product | null): MoreState {
  return {
    description: product?.description ?? '',
    ingredients: product?.ingredients ?? '',
    prepMinutes: product?.prepMinutes != null ? String(product.prepMinutes) : '',
    availableFrom: product?.availableFrom?.slice(0, 5) ?? '',
    availableTo: product?.availableTo?.slice(0, 5) ?? '',
    isTodaysSpecial: product?.isTodaysSpecial ?? false,
    isBestseller: product?.isBestseller ?? false,
    isRecommended: product?.isRecommended ?? false,
    inStock: product?.inStock ?? true,
    stockQty: product?.stockQty != null ? String(product.stockQty) : '',
    isVisible: product?.isVisible ?? true,
  }
}

const toRows = (
  list: { id?: string; name: string; price: number; type?: string | null; qty?: string | null }[] | undefined,
): OptionRow[] =>
  (list ?? []).map((o) => ({ ...newOptionRow(o.name, String(o.price)), id: o.id, type: o.type ?? '', qty: o.qty ?? '' }))

/** "Fried · Half · 6 pcs" for the closed Sizes card. */
const sizeLabel = (s: { name: string; type?: string | null; qty?: string | null }) =>
  [s.type, s.name, s.qty].filter(Boolean).join(' · ')

/**
 * Add or edit an item (07B rule 9): name, price, category and food type, and
 * the photo if there is one. Everything else waits under "More options", in
 * small cards that stay closed until wanted. "Save & add another" keeps the
 * category, so a whole section goes in quickly.
 */
export function ProductForm({ open, onOpenChange, product }: ProductFormProps) {
  const { create, update } = useProductActions()
  const isEdit = product !== null

  const isMobile = useIsMobile()
  const reduce = useReducedMotion()
  const nameInput = useRef<HTMLInputElement>(null)
  const [photoOpen, setPhotoOpen] = useState(false)
  const [moreOpen, setMoreOpen] = useState(false)
  /** The item just saved with "Save & add another". */
  const [added, setAdded] = useState<string | null>(null)
  const [essentials, setEssentials] = useState(() => initialEssentials(product))
  const [more, setMore] = useState(() => initialMore(product))
  const [sizes, setSizes] = useState<OptionRow[]>(() => toRows(product?.variants))
  const [addons, setAddons] = useState<OptionRow[]>(() => toRows(product?.addons))
  const [openPanel, setOpenPanel] = useState<Panel | null>(null)
  const [errors, setErrors] = useState<ProductEssentialsErrors>({})

  function start(from: Product | null) {
    setEssentials(initialEssentials(from))
    setMore(initialMore(from))
    setSizes(toRows(from?.variants))
    setAddons(toRows(from?.addons))
    setOpenPanel(null)
    setPhotoOpen(Boolean(from?.imageUrl))
    setMoreOpen(false)
    setAdded(null)
    setErrors({})
  }

  useEffect(() => {
    if (open) start(product)
  }, [open, product])

  const pending = create.isPending || update.isPending
  const filledSizes = filledOptions(sizes)
  const filledAddons = filledOptions(addons)
  // With sizes, the cheapest one is the price the menu shows "from".
  const sizesFrom = filledSizes.length > 0 ? Math.min(...filledSizes.map((s) => s.price)) : null

  const listPrice = sizesFrom ?? (Number(essentials.price) || 0)
  const hasDiscount = Boolean(essentials.discount && essentials.discount.value > 0)

  function setE(patch: Partial<ProductEssentialsValue>) {
    setEssentials((e) => ({ ...e, ...patch }))
  }

  function setM<K extends keyof MoreState>(key: K, value: MoreState[K]) {
    setMore((m) => ({ ...m, [key]: value }))
  }

  async function handleSubmit(another = false) {
    const found = validateEssentials(
      sizesFrom != null ? { ...essentials, price: String(sizesFrom) } : essentials,
    )
    setErrors(found)
    if (Object.keys(found).length > 0) {
      if (found.discount) {
        setMoreOpen(true)
        setOpenPanel('discount')
      }
      return
    }

    const discount = essentials.discount && essentials.discount.value > 0 ? essentials.discount : null
    const { mrp, sellingPrice } = pricing(listPrice, discount)

    const values: ProductFormValues = {
      name: essentials.name.trim(),
      categoryId: essentials.section.id,
      categoryName: essentials.section.name?.trim() || null,
      description: more.description.trim(),
      ingredients: more.ingredients.trim(),
      mrp,
      sellingPrice,
      discount,
      variants: filledSizes,
      addons: filledAddons,
      foodType: essentials.foodType,
      availableFrom: more.availableFrom || undefined,
      availableTo: more.availableTo || undefined,
      prepMinutes: more.prepMinutes ? Number(more.prepMinutes) : null,
      isTodaysSpecial: more.isTodaysSpecial,
      isBestseller: more.isBestseller,
      isRecommended: more.isRecommended,
      inStock: more.inStock,
      stockQty: more.stockQty.trim() === '' ? null : Number(more.stockQty),
      isVisible: more.isVisible,
      image: essentials.image,
    }

    try {
      if (isEdit) {
        await update.mutateAsync({ id: product.id, values })
        toast.success('Item saved')
      } else {
        const saved = await create.mutateAsync(values)
        if (another) {
          start(null)
          // A category made with this item is a real one now.
          setEssentials({ ...initialEssentials(null), section: { id: saved.categoryId ?? null, name: null } })
          setAdded(saved.name)
          nameInput.current?.focus()
          return
        }
        toast.success(`${saved.name} is on your menu`)
      }
      onOpenChange(false)
    } catch (err) {
      toast.error(err instanceof ApiError ? err.message : MESSAGES.errors.generic)
    }
  }

  const toggle = (panel: Panel) => setOpenPanel((p) => (p === panel ? null : panel))
  const tagCount = [more.isBestseller, more.isTodaysSpecial, more.isRecommended].filter(Boolean).length

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent
        side={isMobile ? 'bottom' : 'right'}
        className={cn('flex flex-col gap-0 p-0', isMobile ? 'h-[94dvh] rounded-t-card' : 'w-full max-w-md sm:max-w-md')}
        // A stray tap beside the form must not throw away what was typed; the
        // ✕ above closes it.
        onInteractOutside={(e) => e.preventDefault()}
        onOpenAutoFocus={(e) => {
          // Straight to the name for a new item; an old one opens to be read.
          e.preventDefault()
          if (!isEdit) nameInput.current?.focus()
        }}
      >
        <SheetHeader className="border-b border-border px-5 py-4">
          <SheetTitle>{isEdit ? 'Edit item' : 'Add item'}</SheetTitle>
          <SheetDescription className="sr-only">Name, price and category are enough.</SheetDescription>
        </SheetHeader>

        <div className="flex-1 space-y-5 overflow-y-auto px-5 py-5">
          <AnimatePresence initial={false}>
            {added && (
              <motion.p
                key={added}
                role="status"
                initial={reduce ? false : { opacity: 0, y: -8 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0 }}
                className="flex items-start gap-2.5 rounded-2xl bg-success-soft px-4 py-3 text-caption font-medium text-foreground"
              >
                <CircleCheck className="size-5 shrink-0 text-success" aria-hidden />
                {added} is on your menu. Add the next one.
              </motion.p>
            )}
          </AnimatePresence>

          <div className="space-y-1.5">
            <Label htmlFor="p-name">Item name</Label>
            <Input
              ref={nameInput}
              id="p-name"
              value={essentials.name}
              onChange={(e) => setE({ name: e.target.value })}
              placeholder="e.g. Paneer tikka"
              aria-invalid={Boolean(errors.name)}
              maxLength={120}
            />
            {errors.name && <p className="text-caption text-destructive">{errors.name}</p>}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="p-price">Price</Label>
            {sizesFrom != null ? (
              <p className="rounded-xl border border-border bg-surface-muted px-4 py-3 text-caption text-text-secondary">
                <span className="font-semibold text-foreground">From ₹{sizesFrom}</span> · set by the sizes below
              </p>
            ) : (
              <div className="relative">
                <span className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 text-body font-semibold text-text-secondary">₹</span>
                <Input
                  id="p-price"
                  inputMode="decimal"
                  value={essentials.price}
                  onChange={(e) => setE({ price: e.target.value.replace(/[^\d.]/g, '') })}
                  placeholder="0"
                  className="pl-9 text-body-lg font-semibold"
                  aria-invalid={Boolean(errors.price)}
                />
              </div>
            )}
            {errors.price && sizesFrom == null && <p className="text-caption text-destructive">{errors.price}</p>}
          </div>

          <ProductCategorySelect short value={essentials.section} onChange={(section) => setE({ section })} />

          <FoodTypePicker short value={essentials.foodType} onChange={(foodType) => setE({ foodType })} />

          {photoOpen ? (
            <ImageCropField
              label="Photo"
              variant="hero"
              shape="rect"
              aspect={4 / 3}
              value={essentials.image}
              previewUrl={product?.imageUrl}
              onChange={(image) => setE({ image })}
              output={PRODUCT_PHOTO_OUTPUT}
              hint="A bright, close-up photo sells best"
            />
          ) : (
            <button
              type="button"
              onClick={() => setPhotoOpen(true)}
              className="flex min-h-14 w-full items-center gap-3 rounded-2xl border border-dashed border-border-strong bg-surface px-4 text-left font-semibold text-foreground outline-none hover:border-primary focus-visible:ring-2 focus-visible:ring-primary"
            >
              <Camera className="size-5.5 text-primary" aria-hidden />
              <span>
                Add a photo <span className="font-normal text-text-secondary">(optional)</span>
              </span>
            </button>
          )}

          <div>
            <button
              type="button"
              onClick={() => setMoreOpen(!moreOpen)}
              aria-expanded={moreOpen}
              className="flex min-h-16 w-full items-center gap-3 rounded-2xl border border-border bg-surface px-4 text-left outline-none hover:border-border-strong focus-visible:ring-2 focus-visible:ring-primary"
            >
              <span className="min-w-0 flex-1">
                <span className="block font-semibold text-foreground">More options</span>
                <span className="block text-caption text-text-secondary">Discount, sizes, add-ons, stock, description</span>
              </span>
              <ChevronDown className={cn('size-5 transition-transform', moreOpen && 'rotate-180')} aria-hidden />
            </button>
          </div>

          {moreOpen && (
            <motion.div initial={reduce ? false : { opacity: 0, y: -6 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.2 }} className="space-y-3">
              <MorePanel
                icon={<BadgePercent className="size-4" />}
                title="Discount"
                summary={hasDiscount ? `Customers pay ₹${applyDiscount(listPrice, essentials.discount)}` : 'A % or ₹ off this item'}
                open={openPanel === 'discount'}
                onToggle={() => {
                  toggle('discount')
                  if (openPanel !== 'discount' && !essentials.discount) setE({ discount: { type: 'percent', value: 0 } })
                }}
              >
                <DiscountField
                  price={listPrice}
                  value={essentials.discount}
                  onChange={(discount) => setE({ discount })}
                  error={errors.discount}
                  perSize={sizesFrom != null}
                />
                <FeeBreakdown
                  price={applyDiscount(listPrice, essentials.discount)}
                  note={sizesFrom != null ? 'For the cheapest size; every size works the same way.' : 'Same price for the customer in cash or online.'}
                />
              </MorePanel>

              <MorePanel
                icon={<Layers className="size-4" />}
                title="Sizes & types"
                summary={
                  filledSizes.length > 0
                    ? filledSizes.map(sizeLabel).join(', ')
                    : 'Half / Full, 6 pcs, Steam / Fried — each with its own price'
                }
                count={filledSizes.length}
                open={openPanel === 'sizes'}
                onToggle={() => toggle('sizes')}
              >
                <OptionRowsEditor
                  rows={sizes}
                  onChange={setSizes}
                  namePlaceholder="Size, e.g. Half"
                  pricePlaceholder="199"
                  addLabel="Add size"
                  suggestions={['Small', 'Medium', 'Large', 'Half', 'Full', 'Regular']}
                  max={30}
                  withTypeAndQty
                />
                {sizesFrom != null && essentials.discount && essentials.discount.value > 0 && (
                  <p className="text-small text-text-secondary">
                    Your discount applies to every size — the cheapest becomes ₹{applyDiscount(sizesFrom, essentials.discount)}.
                  </p>
                )}
              </MorePanel>

              <MorePanel
                icon={<ListPlus className="size-4" />}
                title="Add-ons"
                summary={
                  filledAddons.length > 0
                    ? filledAddons.map((a) => a.name).join(' · ')
                    : 'Extras customers can add, like extra cheese or a dip'
                }
                count={filledAddons.length}
                open={openPanel === 'addons'}
                onToggle={() => toggle('addons')}
              >
                <OptionRowsEditor
                  rows={addons}
                  onChange={setAddons}
                  namePlaceholder="Add-on, e.g. Extra cheese"
                  pricePlaceholder="30"
                  addLabel="Add add-on"
                  suggestions={['Extra cheese', 'Extra dip', 'Extra toppings', 'Extra sauce']}
                  max={20}
                />
              </MorePanel>

              <MorePanel
                icon={<NotebookText className="size-4" />}
                title="Description & timings"
                summary={more.description.trim() || 'What it is, prep time, when it’s served'}
                open={openPanel === 'details'}
                onToggle={() => toggle('details')}
              >
                <div className="space-y-3">
                  <div className="space-y-1.5">
                    <Label htmlFor="p-desc">Description</Label>
                    <Textarea
                      id="p-desc"
                      value={more.description}
                      onChange={(e) => setM('description', e.target.value)}
                      rows={3}
                      placeholder="Short, tasty description"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="p-prep">Preparation time (minutes)</Label>
                    <Input
                      id="p-prep"
                      inputMode="numeric"
                      value={more.prepMinutes}
                      onChange={(e) => setM('prepMinutes', e.target.value)}
                      placeholder="15"
                    />
                  </div>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1.5">
                      <Label htmlFor="p-from">Available from</Label>
                      <Input id="p-from" type="time" value={more.availableFrom} onChange={(e) => setM('availableFrom', e.target.value)} />
                    </div>
                    <div className="space-y-1.5">
                      <Label htmlFor="p-to">Available to</Label>
                      <Input id="p-to" type="time" value={more.availableTo} onChange={(e) => setM('availableTo', e.target.value)} />
                    </div>
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="p-ingredients">Ingredients</Label>
                    <Textarea
                      id="p-ingredients"
                      value={more.ingredients}
                      onChange={(e) => setM('ingredients', e.target.value)}
                      rows={2}
                    />
                  </div>
                </div>
              </MorePanel>

              <MorePanel
                icon={<Tags className="size-4" />}
                title="Stock & tags"
                summary={[
                  more.stockQty.trim() !== ''
                    ? `${more.stockQty} in stock`
                    : more.inStock
                      ? 'In stock'
                      : 'Out of stock',
                  !more.isVisible && 'Hidden',
                  tagCount > 0 && `${tagCount} tag${tagCount > 1 ? 's' : ''}`,
                ]
                  .filter(Boolean)
                  .join(' · ')}
                open={openPanel === 'tags'}
                onToggle={() => toggle('tags')}
              >
                <div className="space-y-1.5 pb-2">
                  <Label htmlFor="p-stock">Stock quantity</Label>
                  <Input
                    id="p-stock"
                    inputMode="numeric"
                    value={more.stockQty}
                    onChange={(e) => setM('stockQty', e.target.value.replace(/\D/g, '').slice(0, 7))}
                    placeholder="Leave empty if you don't count"
                  />
                  <p className="text-small text-text-muted">
                    Goes down with every order — alone or in a combo — and turns “Out of stock” at 0.
                  </p>
                </div>
                <div className="divide-y divide-border">
                  {more.stockQty.trim() === '' && (
                    <FlagRow label="In stock" checked={more.inStock} onChange={(v) => setM('inStock', v)} />
                  )}
                  <FlagRow label="Visible on menu" checked={more.isVisible} onChange={(v) => setM('isVisible', v)} />
                  <FlagRow label="Bestseller" checked={more.isBestseller} onChange={(v) => setM('isBestseller', v)} />
                  <FlagRow label="Today's special" checked={more.isTodaysSpecial} onChange={(v) => setM('isTodaysSpecial', v)} />
                  <FlagRow label="Recommended" checked={more.isRecommended} onChange={(v) => setM('isRecommended', v)} />
                </div>
              </MorePanel>
            </motion.div>
          )}
        </div>

        <SheetFooter className="flex-row gap-3 border-t border-border px-5 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-4">
          {!isEdit && (
            <Button variant="outline" className="flex-1 whitespace-nowrap px-3" onClick={() => void handleSubmit(true)} disabled={pending}>
              Save & add another
            </Button>
          )}
          <Button className="flex-1" onClick={() => void handleSubmit()} isLoading={pending}>
            Save
          </Button>
        </SheetFooter>
      </SheetContent>
    </Sheet>
  )
}

/** A closed-by-default card: title + one-line summary; tap to open its fields. */
function MorePanel({
  icon,
  title,
  summary,
  count,
  open,
  onToggle,
  children,
}: {
  icon: ReactNode
  title: string
  summary: string
  count?: number
  open: boolean
  onToggle: () => void
  children: ReactNode
}) {
  return (
    <div className={cn('rounded-2xl border bg-surface transition-colors', open ? 'border-primary/40 shadow-soft' : 'border-border')}>
      <button
        type="button"
        onClick={onToggle}
        aria-expanded={open}
        className="flex w-full items-center gap-3 px-4 py-3.5 text-left"
      >
        <span className="grid size-9 shrink-0 place-items-center rounded-xl bg-primary-soft text-primary">{icon}</span>
        <span className="min-w-0 flex-1">
          <span className="flex items-center gap-1.5 text-caption font-bold text-foreground">
            {title}
            {count != null && count > 0 && (
              <span className="rounded-full bg-primary px-1.5 text-[10px] leading-4 text-primary-foreground">{count}</span>
            )}
          </span>
          <span className="block truncate text-small text-text-muted">{summary}</span>
        </span>
        <ChevronDown className={cn('size-4 shrink-0 text-text-muted transition-transform', open && 'rotate-180')} aria-hidden />
      </button>
      {open && <div className="border-t border-border px-4 pb-4 pt-3">{children}</div>}
    </div>
  )
}

function FlagRow({
  label,
  checked,
  onChange,
}: {
  label: string
  checked: boolean
  onChange: (v: boolean) => void
}) {
  return (
    <label className="flex items-center justify-between gap-4 py-3">
      <span className="text-caption font-medium text-foreground">{label}</span>
      <Switch checked={checked} onCheckedChange={onChange} />
    </label>
  )
}
