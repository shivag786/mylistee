import { useEffect, useMemo, useState } from 'react'
import { Minus, Plus } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from '@/components/ui/dialog'
import { sizePrice } from '@/features/owner/sizes'
import type { Product } from '@/features/owner/productTypes'
import { cn } from '@/utils/cn'
import type { PickedLine } from './MenuPicker'

const money = (n: number) => `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}`

/**
 * Size and add-ons for one dish. Keys: 1–9 pick the size, + / − change the
 * quantity, Enter adds it.
 */
export function OptionsDialog({
  product,
  quantity = 1,
  variant: startVariant,
  onClose,
  onAdd,
}: {
  product: Product | null
  quantity?: number
  variant?: string
  onClose: () => void
  onAdd: (line: PickedLine) => void
}) {
  const [variant, setVariant] = useState<string | undefined>()
  const [addons, setAddons] = useState<string[]>([])
  const [qty, setQty] = useState(1)

  useEffect(() => {
    setVariant(startVariant ?? product?.variants[0]?.id)
    setAddons([])
    setQty(quantity)
  }, [product, quantity, startVariant])

  const unit = useMemo(() => {
    if (!product) return 0
    const v = product.variants.find((x) => x.id === variant)
    const base = v ? sizePrice(v) : (product.effectivePrice ?? product.sellingPrice)
    return base + product.addons.filter((a) => a.id && addons.includes(a.id)).reduce((s, a) => s + a.price, 0)
  }, [product, variant, addons])

  if (!product) return null
  const v = product.variants.find((x) => x.id === variant)

  function add() {
    if (!product) return
    onAdd({
      type: 'product',
      id: product.id,
      name: v ? `${product.name} (${v.name})` : product.name,
      unitPrice: unit,
      imageUrl: product.imageUrl,
      variant,
      addons,
      quantity: qty,
    })
  }

  return (
    <Dialog open onOpenChange={(o) => !o && onClose()}>
      <DialogContent
        className="max-w-sm"
        onKeyDown={(e) => {
          const n = Number(e.key)
          if (n >= 1 && n <= 9 && !e.altKey && !e.ctrlKey && product.variants[n - 1]) {
            e.preventDefault()
            setVariant(product.variants[n - 1].id)
          } else if (e.key === '+' || e.key === '=') {
            e.preventDefault()
            setQty((q) => Math.min(50, q + 1))
          } else if (e.key === '-') {
            e.preventDefault()
            setQty((q) => Math.max(1, q - 1))
          } else if (e.key === 'Enter' && (e.target as HTMLElement).tagName !== 'BUTTON') {
            e.preventDefault()
            add()
          }
        }}
      >
        <DialogHeader>
          <DialogTitle>{product.name}</DialogTitle>
          <DialogDescription>
            {product.variants.length > 1 ? 'Pick the size (keys 1–9), add-ons, then Enter.' : 'Pick add-ons, then Enter.'}
          </DialogDescription>
        </DialogHeader>
        {product.variants.length > 0 && (
          <div className="flex flex-wrap gap-2">
            {product.variants.map((x, i) => (
              <button
                key={x.id}
                type="button"
                onClick={() => setVariant(x.id)}
                className={cn(
                  'rounded-xl border px-3 py-2 text-caption font-semibold',
                  variant === x.id ? 'border-primary bg-primary-soft text-primary' : 'border-border',
                )}
              >
                {i < 9 && <kbd className="mr-1.5 rounded bg-surface-muted px-1 text-small text-text-muted">{i + 1}</kbd>}
                {x.name} · {money(sizePrice(x))}
              </button>
            ))}
          </div>
        )}
        {product.addons.length > 0 && (
          <div className="space-y-1.5">
            <p className="text-caption font-bold">Add-ons</p>
            {product.addons.map((a) => (
              <label key={a.id} className="flex items-center gap-2 text-caption">
                <input
                  type="checkbox"
                  checked={!!a.id && addons.includes(a.id)}
                  onChange={(e) => a.id && setAddons(e.target.checked ? [...addons, a.id] : addons.filter((x) => x !== a.id))}
                />
                <span className="flex-1">{a.name}</span>
                <span>+{money(a.price)}</span>
              </label>
            ))}
          </div>
        )}
        <div className="flex items-center gap-3">
          <Button variant="outline" size="sm" onClick={() => setQty(Math.max(1, qty - 1))} aria-label="One less">
            <Minus className="size-4" />
          </Button>
          <span className="w-6 text-center font-bold">{qty}</span>
          <Button variant="outline" size="sm" onClick={() => setQty(Math.min(50, qty + 1))} aria-label="One more">
            <Plus className="size-4" />
          </Button>
          <span className="ml-auto text-body font-extrabold">{money(unit * qty)}</span>
        </div>
        <DialogFooter>
          <Button fullWidth autoFocus onClick={add}>
            Add to bill <kbd className="ml-2 rounded bg-white/20 px-1.5 text-small">Enter</kbd>
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  )
}
