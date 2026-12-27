import { useState } from 'react'
import { Navigation } from 'lucide-react'
import { Dialog, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog'
import { cn } from '@/utils/cn'
import { cityArt } from './cityArt'
import { FIELD, H2_SMALL } from './parts'
import { shopCount } from './text'
import type { CityChoice } from './useHomeCity'

export function CityArtwork({ city, className, title }: { city: string; className?: string; title?: boolean }) {
  const art = cityArt(city)
  return (
    <svg
      viewBox="2 2 44 40"
      fill="none"
      stroke="currentColor"
      strokeLinecap="round"
      strokeLinejoin="round"
      className={className}
      {...(title ? { role: 'img', 'aria-label': art.landmark } : { 'aria-hidden': true })}
    >
      <path d={art.path} />
    </svg>
  )
}

/** One city: its landmark, name and how many shops it has. */
export function CityTile({ city, active, onPick }: { city: CityChoice; active: boolean; onPick: (name: string) => void }) {
  return (
    <button
      type="button"
      aria-pressed={active}
      onClick={() => onPick(city.name)}
      className={cn('rounded-[18px] border-2 px-1 pb-2.5 pt-3 text-center text-[15px] font-semibold text-foreground transition hover:border-primary', active ? 'border-primary bg-mkt-tint' : 'border-mkt-line bg-surface')}
    >
      <CityArtwork city={city.name} className="mx-auto mb-1 h-[46px] w-[50px] stroke-[1.5] text-primary" />
      {city.name}
      <span className="block text-[13px] font-normal text-text-secondary">{shopCount(city.shops)}</span>
    </button>
  )
}

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  city: string | null
  cities: CityChoice[]
  onPick: (name: string) => void
  onUseLocation: () => void
}

/** "Where are you?" */
export function CityPicker({ open, onOpenChange, city, cities, onPick, onUseLocation }: Props) {
  const [term, setTerm] = useState('')
  const found = cities.filter((c) => c.name.toLowerCase().includes(term.trim().toLowerCase()))
  const groups = [
    { name: 'India', list: found.filter((c) => !c.abroad) },
    { name: 'Outside India', list: found.filter((c) => c.abroad) },
  ].filter((g) => g.list.length > 0)

  function close(next: boolean) {
    onOpenChange(next)
    if (!next) setTerm('')
  }

  return (
    <Dialog open={open} onOpenChange={close}>
      <DialogContent
        className="block max-h-[88dvh] overflow-y-auto rounded-[28px] bg-surface px-5 pb-7 pt-6 sm:max-w-[860px] [&_[data-slot=dialog-close]]:grid [&_[data-slot=dialog-close]]:size-11 [&_[data-slot=dialog-close]]:place-items-center [&_[data-slot=dialog-close]]:rounded-full [&_[data-slot=dialog-close]]:bg-mkt-sand [&_[data-slot=dialog-close]]:opacity-100"
        onOpenAutoFocus={(e) => e.preventDefault()}
      >
        <DialogTitle className={H2_SMALL}>Where are you?</DialogTitle>
        <DialogDescription className="sr-only">Pick the city whose shops you want to see.</DialogDescription>
        <div className="mb-[22px] mt-5 flex flex-wrap gap-2.5">
          <input
            value={term}
            onChange={(e) => setTerm(e.target.value)}
            placeholder="Type your city"
            aria-label="Search your city"
            className={cn(FIELD, 'w-auto min-w-0 flex-[1_1_240px] border-2 border-primary')}
          />
          <button
            type="button"
            onClick={() => {
              onUseLocation()
              close(false)
            }}
            className="inline-flex h-[54px] items-center gap-2 rounded-[14px] bg-mkt-tint px-5 text-[16px] font-semibold text-mkt-tint-ink"
          >
            <Navigation className="size-[17px]" aria-hidden /> Use my location
          </button>
        </div>
        {groups.map((g) => (
          <div key={g.name} className="mb-[22px] last:mb-0">
            <h3 className="mb-2.5 font-heading text-[18px] font-extrabold">{g.name}</h3>
            <div className="grid grid-cols-3 gap-2 sm:grid-cols-[repeat(auto-fill,minmax(98px,1fr))]">
              {g.list.map((c) => (
                <CityTile
                  key={c.name}
                  city={c}
                  active={c.name === city}
                  onPick={(name) => {
                    onPick(name)
                    close(false)
                  }}
                />
              ))}
            </div>
          </div>
        ))}
        {groups.length === 0 && <p className="text-[16px]">We don’t have a page for this city yet.</p>}
      </DialogContent>
    </Dialog>
  )
}
