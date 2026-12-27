import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'
import { ErrorState } from '@/components/feedback/ErrorState'
import { ROUTES } from '@/constants/routes'
import type { Business } from '@/features/businesses/types'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { byInterest, SHOP_FILTERS, type ShopFilter } from './homeData'
import { H2_SMALL } from './parts'
import { PhotoShopCard, PlainShopCard } from './ShopCards'
import { shopCount } from './text'

interface Props {
  city: string
  /** Shops of the city that match the search. */
  shops: Business[]
  /** How many the city has in all. */
  total: number
  /** The city has more than one page of shops. */
  hasMore: boolean
  search: string
  onClearSearch: () => void
  near: boolean
  loading: boolean
  failed: boolean
  onRetry: () => void
}

const PHOTO_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(47%,240px),1fr))] gap-3.5'
const PLAIN_GRID = 'grid grid-cols-[repeat(auto-fill,minmax(min(100%,330px),1fr))] gap-3'
/** Fewer shops than this and the city asks for more. */
const FEW_SHOPS = 3

/** The shops of a city: filters, the ones with dish photos, then the rest. */
export function ShopExplorer({ city, shops, total, hasMore, search, onClearSearch, near, loading, failed, onRetry }: Props) {
  const isMobile = useIsMobile()
  const [on, setOn] = useState<ShopFilter[]>([])
  const [category, setCategory] = useState<string | null>(null)
  const [all, setAll] = useState(false)

  const list = useMemo(() => {
    const kept = shops.filter((b) => (!category || b.category === category) && SHOP_FILTERS.every((f) => !on.includes(f.key) || f.test(b)))
    // Near me: the server already sent the nearest first.
    return near ? kept : [...kept].sort(byInterest)
  }, [shops, category, on, near])
  const photos = list.filter((b) => b.previewImage)
  const plain = list.filter((b) => !b.previewImage)
  const [photoLimit, plainLimit] = all ? [Infinity, Infinity] : isMobile ? [6, 4] : [8, 6]
  const few = total < FEW_SHOPS
  const narrowed = category ? `Only ${category}` : search ? `Search: ${search}` : null

  return (
    <section id="shops" aria-label="Shops" className="scroll-mt-4">
      <div className="mb-[22px] flex w-fit max-w-full gap-2 overflow-x-auto rounded-[18px] border border-mkt-line bg-surface p-[9px] [scrollbar-width:none]">
        {SHOP_FILTERS.map((f) => {
          const active = on.includes(f.key)
          return (
            <button
              key={f.key}
              type="button"
              aria-pressed={active}
              onClick={() => setOn(active ? on.filter((k) => k !== f.key) : [...on, f.key])}
              className={cn('h-11 shrink-0 rounded-[12px] px-4 text-[15px] font-semibold transition', active ? 'bg-mkt-link text-white' : 'bg-mkt-sand/60 text-foreground hover:bg-mkt-sand')}
            >
              {f.name}
            </button>
          )
        })}
      </div>

      {failed ? (
        <ErrorState onRetry={onRetry} />
      ) : loading ? (
        <div className={PHOTO_GRID} aria-label="Loading shops">
          {Array.from({ length: photoLimit }, (_, i) => (
            <div key={i} className="skeleton h-[280px] rounded-[20px]" />
          ))}
        </div>
      ) : (
        <>
          <div className="mb-3.5 flex flex-wrap items-baseline justify-between gap-x-4 gap-y-0.5">
            <h2 className={H2_SMALL}>{search ? `“${search}” in ${city}` : near ? 'Shops near you' : `Shops in ${city}`}</h2>
            <span className="text-[15px] text-text-secondary" aria-live="polite">
              {shopCount(list.length)}
              {list.length > 1 && (near ? ', nearest first' : ', open ones first')}
            </span>
          </div>
          {narrowed && (
            <button
              type="button"
              onClick={() => {
                setCategory(null)
                onClearSearch()
              }}
              className="mb-3.5 h-11 max-w-full truncate rounded-[12px] bg-mkt-link px-4 text-[15px] font-semibold text-white"
            >
              {narrowed} · show all again
            </button>
          )}

          {photos.length > 0 && (
            <div className={PHOTO_GRID}>
              {photos.slice(0, photoLimit).map((s) => (
                <PhotoShopCard key={s.id} shop={s} near={near} onCategory={setCategory} />
              ))}
            </div>
          )}
          {(plain.length > 0 || few) && (
            <>
              {photos.length > 0 && <h3 className="mb-3 mt-[30px] font-heading text-[22px] font-extrabold leading-tight">More shops in {city}</h3>}
              <div className={PLAIN_GRID}>
                {plain.slice(0, plainLimit).map((s) => (
                  <PlainShopCard key={s.id} shop={s} near={near} onCategory={setCategory} />
                ))}
                {few && (
                  <div className="flex flex-col gap-1 rounded-[18px] border-2 border-dashed border-mkt-deep-line px-4 py-3.5">
                    <b className="font-heading text-[19px] font-extrabold leading-tight">Own a shop in {city}?</b>
                    <span className="text-[15px] text-text-secondary">Be one of the first people see here.</span>
                    <Link to={ROUTES.ownerSignup} className="py-2 font-semibold text-mkt-link underline underline-offset-2">Add your shop free</Link>
                  </div>
                )}
              </div>
            </>
          )}
          {list.length === 0 && <p className="px-1 py-5 text-[17px]">Nothing matches this in {city}. Try another word or turn off a filter.</p>}

          {!all && (photos.length > photoLimit || plain.length > plainLimit) ? (
            <MoreButton onClick={() => setAll(true)}>Show all {list.length} shops</MoreButton>
          ) : (
            hasMore && (
              <Link to={ROUTES.explore} className={MORE}>See more shops</Link>
            )
          )}
        </>
      )}
    </section>
  )
}

const MORE = 'mx-auto mt-5 flex h-[50px] w-fit items-center rounded-full border-2 border-primary px-[26px] text-[16px] font-semibold text-mkt-link transition hover:bg-mkt-tint'

function MoreButton({ onClick, children }: { onClick: () => void; children: React.ReactNode }) {
  return (
    <button type="button" onClick={onClick} className={MORE}>
      {children}
    </button>
  )
}
