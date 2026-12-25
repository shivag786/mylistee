import { useEffect, useRef, useState, type ReactNode } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Star, Store } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Festival } from '../festivals'
import type { PublicBusiness } from '../publicTypes'
import { shopStatus } from '../shopStatus'

/**
 * Top of the page of a shop that has the games: its name on a lit board, the
 * awning, and what is in the window (children), as wide as the screen and
 * hanging right under the header.
 */
export function ShopFront({
  business,
  festival,
  favourite,
  onReviews,
  children,
}: {
  business: PublicBusiness
  /** What it wears today; null = the everyday look. */
  festival: Festival | null
  favourite: ReactNode
  /** Opens the reviews when the rating is tapped. */
  onReviews: () => void
  children: ReactNode
}) {
  const reduce = useReducedMotion()
  const status = shopStatus(business)

  return (
    <header
      data-festival={festival?.key ?? 'none'}
      className="front-sky relative mx-[calc(50%-50vw)] -mt-4 mb-5 overflow-hidden sm:-mt-6"
    >
      <motion.div
        initial={reduce ? false : { y: -190, rotate: -4 }}
        animate={{ y: 0, rotate: 0 }}
        transition={{
          y: { type: 'spring', stiffness: 260, damping: 17 },
          rotate: { type: 'spring', stiffness: 90, damping: 5, delay: 0.2 },
        }}
        className="relative z-[2] mx-auto w-[calc(100%-24px)] max-w-150 origin-[50%_-40px] pt-2.5"
      >
        <span aria-hidden className="absolute -top-15 left-[18%] h-20 w-1 bg-front-deep" />
        <span aria-hidden className="absolute -top-15 right-[18%] h-20 w-1 bg-front-deep" />
        <div className="front-board relative flex items-center gap-3 rounded-2xl px-4.5 py-4 text-white md:gap-4.5 md:px-6.5 md:py-5">
          {festival?.cap && (
            <img
              src={festival.cap}
              alt=""
              className="pointer-events-none absolute -left-[1%] -top-2.5 z-[2] h-6.5 w-[102%] max-w-none"
            />
          )}
          <Bulbs />
          {festival && (
            <img
              src={festival.pin}
              alt=""
              className="pointer-events-none absolute -top-1 left-6 z-[3] h-7 w-auto max-w-12 -rotate-[14deg] object-contain md:left-8 md:h-9 md:max-w-16"
            />
          )}
          <span className="grid size-14 shrink-0 place-items-center overflow-hidden rounded-full border-3 border-front-gold bg-white md:size-19">
            {business.logoUrl ? (
              <img src={business.logoUrl} alt="" className="size-full object-cover" />
            ) : (
              <Store className="size-7 text-front-deep" aria-hidden />
            )}
          </span>
          <div className="min-w-0 flex-1">
            <h1 className="text-balance break-words text-[clamp(1.35rem,6.2vw,2.35rem)] font-extrabold leading-[1.12] tracking-tight text-front-cream">
              {business.name}
            </h1>
            <p className="mt-1 flex flex-wrap items-center gap-x-2 text-caption text-front-sand">
              {status && (
                <span>
                  <b className={status.open ? 'text-front-open' : 'text-front-closed'}>
                    {status.label}
                  </b>{' '}
                  {status.detail}
                </span>
              )}
              {business.totalReviews > 0 && (
                <button
                  type="button"
                  onClick={onReviews}
                  className="-my-2 inline-flex min-h-9 items-center gap-1 font-bold text-front-gold"
                >
                  <Star className="size-3.5 fill-current" aria-hidden />
                  {business.averageRating.toFixed(1)} ({business.totalReviews})
                </button>
              )}
            </p>
          </div>
          <div className="relative shrink-0">{favourite}</div>
        </div>
      </motion.div>
      <motion.div
        aria-hidden
        initial={reduce ? false : { scaleY: 0 }}
        animate={{ scaleY: 1 }}
        transition={{ type: 'spring', stiffness: 260, damping: 16, delay: 0.2 }}
        className="front-awning relative z-[1] mt-3 h-11 origin-top"
      />
      {festival && (
        <div
          aria-hidden
          className="pointer-events-none relative z-[2] -mt-12 mb-3 h-9 bg-top bg-repeat-x"
          style={{ backgroundImage: `url("${festival.string}")` }}
        />
      )}
      {children}
      <div aria-hidden className="front-counter h-4 border-t-5 border-front-cream" />
    </header>
  )
}

/** Px between two bulbs. */
const GAP = 26

/** Lights running round the board, as many as its size takes. */
function Bulbs() {
  const box = useRef<HTMLDivElement>(null)
  const [size, setSize] = useState({ w: 0, h: 0 })
  useEffect(() => {
    if (!box.current || typeof ResizeObserver === 'undefined') return
    const watch = new ResizeObserver(([entry]) =>
      setSize({ w: entry.contentRect.width, h: entry.contentRect.height }),
    )
    watch.observe(box.current)
    return () => watch.disconnect()
  }, [])

  const across = Math.round(size.w / GAP)
  const down = Math.max(2, Math.round(size.h / GAP))
  const spots: [string, number][] = []
  if (size.w > 0) {
    for (let i = 0; i <= across; i++) spots.push([`${(i / across) * 96 + 2}%`, 7])
    for (let i = 1; i < down; i++) spots.push(['98%', (i / down) * size.h])
    for (let i = across; i >= 0; i--) spots.push([`${(i / across) * 96 + 2}%`, size.h - 7])
    for (let i = down - 1; i > 0; i--) spots.push(['2%', (i / down) * size.h])
  }
  return (
    <div ref={box} aria-hidden className="pointer-events-none absolute inset-0">
      {spots.map(([left, top], i) => (
        <span
          key={i}
          className={cn('front-bulb absolute -m-1 size-2 rounded-full')}
          style={{ left, top, animationDelay: `${(i % 4) * 0.26 - 1.04}s` }}
        />
      ))}
    </div>
  )
}
