import { Checkbox } from '@/components/ui/checkbox'
import { cn } from '@/utils/cn'
import { SizeTag } from './SizeTag'

export interface OfferSize {
  id: string
  label: string
  price: number
}

/**
 * The sizes an offer is on: tick Full and leave Half, and only Full gets
 * cheaper. `after` is a size's new price, null while there is none to show.
 */
export function OfferSizes({
  sizes,
  picked,
  onChange,
  after,
}: {
  sizes: OfferSize[]
  picked: string[]
  onChange: (ids: string[]) => void
  after: (price: number) => number | null
}) {
  if (sizes.length < 2) return null
  const all = picked.length === sizes.length
  return (
    <fieldset className="space-y-2">
      <div className="flex items-center justify-between gap-3">
        <legend className="float-left text-caption font-medium text-foreground">Offer on which size?</legend>
        {!all && (
          <button
            type="button"
            onClick={() => onChange(sizes.map((s) => s.id))}
            className="rounded-full px-2 py-1 text-small font-semibold text-primary hover:bg-primary-soft"
          >
            All sizes
          </button>
        )}
      </div>
      <ul className="space-y-1.5">
        {sizes.map((s) => {
          const on = picked.includes(s.id)
          const now = on ? after(s.price) : null
          return (
            <li key={s.id}>
              <label
                className={cn(
                  'flex min-h-11 cursor-pointer items-center gap-3 rounded-xl border px-3 py-2 transition-colors',
                  on ? 'border-primary bg-primary-soft' : 'border-border bg-surface',
                )}
              >
                <Checkbox
                  checked={on}
                  onCheckedChange={(v) => onChange(v ? [...picked, s.id] : picked.filter((id) => id !== s.id))}
                  aria-label={s.label}
                />
                <SizeTag size={s.label} />
                <span className="ml-auto flex items-baseline gap-2">
                  {now !== null && now < s.price && (
                    <span className="text-small text-text-muted line-through">₹{s.price}</span>
                  )}
                  <span className="text-caption font-bold tabular-nums text-foreground">₹{now ?? s.price}</span>
                </span>
              </label>
            </li>
          )
        })}
      </ul>
      {picked.length === 0 && <p className="text-small text-destructive">Pick at least one size.</p>}
    </fieldset>
  )
}
