import { useState, type FormEvent } from 'react'
import { Check, Search } from 'lucide-react'
import { EmptyState } from '@/components/feedback/EmptyState'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Card } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { cn } from '@/utils/cn'
import type { PlayShop } from '../insights'

interface PlayShopPickerProps {
  shops: PlayShop[]
  /** The shop on screen now. */
  current: string | null
  onApply: (shop: string) => void
}

/** Choose a shop where the wheel or a game runs, or once ran, then Apply. */
export function PlayShopPicker({ shops, current, onApply }: PlayShopPickerProps) {
  const [search, setSearch] = useState('')
  const [chosen, setChosen] = useState(current)
  const words = search.trim().toLowerCase()
  const shown = shops.filter((s) => `${s.name} ${s.city ?? ''}`.toLowerCase().includes(words))

  function apply(e: FormEvent) {
    e.preventDefault()
    if (chosen) onApply(chosen)
  }

  if (shops.length === 0)
    return <EmptyState title="No spins or games yet" description="Shops come here once they set up the wheel or a game." />

  return (
    <Card padding="sm">
      <form onSubmit={apply} className="space-y-3">
        <h2 className="text-body-lg font-bold text-foreground">Choose a shop</h2>
        <div className="relative">
          <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted" aria-hidden />
          <Input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Shop name or city"
            aria-label="Search shop"
            className="pl-9"
          />
        </div>
        <ul className="max-h-80 space-y-2 overflow-y-auto p-0.5" aria-label="Shops">
          {shown.map((s) => (
            <li key={s.id}>
              <button
                type="button"
                aria-pressed={chosen === s.id}
                onClick={() => setChosen(s.id)}
                className={cn(
                  'flex min-h-14 w-full items-center gap-3 rounded-xl border-2 px-3 py-2 text-left outline-none transition-colors focus-visible:ring-2 focus-visible:ring-primary',
                  chosen === s.id ? 'border-primary bg-primary-soft' : 'border-border bg-surface hover:bg-surface-muted',
                )}
              >
                <span
                  aria-hidden
                  className={cn(
                    'grid size-5 shrink-0 place-items-center rounded-full border-2',
                    chosen === s.id ? 'border-primary bg-primary text-primary-foreground' : 'border-border-strong',
                  )}
                >
                  {chosen === s.id && <Check className="size-3" />}
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 break-words text-body font-bold leading-tight text-foreground">{s.name}</span>
                  <span className="block text-small text-text-secondary">
                    {[s.city, `${s.plays} played`, `${s.won} won`, `${s.taken} taken`].filter(Boolean).join(' · ')}
                  </span>
                </span>
                <Badge tone={s.on ? 'success' : 'neutral'}>{s.on ? 'On now' : 'Stopped'}</Badge>
              </button>
            </li>
          ))}
          {shown.length === 0 && <li className="p-3 text-caption text-text-secondary">No shop with this name.</li>}
        </ul>
        <Button type="submit" fullWidth size="md" className="sm:w-auto sm:min-w-40" disabled={!chosen}>
          Apply
        </Button>
      </form>
    </Card>
  )
}
