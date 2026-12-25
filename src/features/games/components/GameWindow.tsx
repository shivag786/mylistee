import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { FestivalScene } from '@/features/businesses/components/FestivalWindow'
import type { Festival } from '@/features/businesses/festivals'
import type { PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { useSpinPlay } from '@/features/spinner/useSpinPlay'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { GAME_WORDS } from '../gameLooks'
import type { AnyGame, LockedGame, ShopGame } from '../types'
import { useGamePlay } from '../useGamePlay'
import { GameCharacter } from './GameCharacter'
import { GameShutter } from './GameShutter'

/** How often someone in the window asks to be played. */
const HOP_MS = 4200
/** How long a sleeping game tells what wakes it. */
const TELL_MS = 2400

interface Stand {
  key: AnyGame
  name: string
  line: string
  action: string
  say: string
  asleep: boolean
  /** No prize on it: it can only be looked at. */
  locked?: boolean
  play: () => void
}

interface GameWindowProps {
  business: PublicBusiness
  spin: SpinState
  games: ShopGame[]
  /** The shop's games without a prize now. */
  locked: LockedGame[]
  festival: Festival | null
  tableId: string | null
}

/**
 * The shop window: the wheel and the games running here, as characters. One at
 * a time on a phone, side by side from a tablet up. A game not open yet sleeps
 * until the one before it is won; one without a prize is locked, and with no
 * prize at all the shutter is down.
 */
export function GameWindow({ business, spin, games, locked, festival, tableId }: GameWindowProps) {
  const reduce = useReducedMotion()
  const wide = !useIsMobile()
  // The wheel stands right here, so it does not open over the window by itself.
  const wheel = useSpinPlay({ business, spin, tableId, offer: false })
  const { play, open, done, playing, dialog } = useGamePlay(business.slug, business.name, games)
  const [told, setTold] = useState<AnyGame | null>(null)
  const [hops, setHops] = useState<{ key: AnyGame; n: number } | null>(null)
  const jump = useCallback((key: AnyGame) => setHops((h) => ({ key, n: (h?.n ?? 0) + 1 })), [])

  const stands: Stand[] = games.map((g, i) => {
    const asleep = !open.has(g.game)
    const won = g.won || done.includes(g.game)
    const before = games[i - 1]?.name
    return {
      key: g.game,
      name: g.name,
      line: asleep
        ? `Win ${before} to wake it`
        : g.prizes > 1
          ? `Win 1 of ${g.prizes} prizes`
          : 'Win it, the prize is yours',
      action: asleep ? 'Wake up' : won ? 'Again' : 'Play',
      say: asleep
        ? told === g.game
          ? `Win ${before} first…`
          : 'Zzz…'
        : won
          ? 'Win again?'
          : (festival?.say[(i + 1) % 2] ?? GAME_WORDS[g.game].say),
      asleep,
      play: () => {
        if (!asleep) return play(g)
        setTold(g.game)
        jump(g.game)
      },
    }
  })
  if (spin.available) {
    const [line, action, say] = wheel.used
      ? ['New free spin tomorrow', 'See wheel', 'Come back tomorrow!']
      : wheel.keptTill
        ? [`Your box is kept till ${wheel.keptTill}`, 'Open box', 'Your box is still locked!']
        : ['1 free spin every day', 'Spin', festival?.say[0] ?? 'Give me a spin!']
    stands.unshift({
      key: 'spin',
      name: 'Spin & Win',
      line,
      action,
      say,
      asleep: false,
      play: wheel.play,
    })
  }

  const shut = stands.length === 0
  if (!shut) {
    const waiting: { game: AnyGame; name: string }[] = spin.available
      ? locked
      : [{ game: 'spin', name: 'Spin & Win' }, ...locked]
    for (const g of waiting)
      stands.push({
        key: g.game,
        name: g.name,
        line: 'Opening soon',
        action: '',
        say: told === g.game ? 'Locked for now' : '',
        asleep: false,
        locked: true,
        play: () => {
          setTold(g.game)
          jump(g.game)
        },
      })
  }

  useEffect(() => {
    if (!told) return
    const id = window.setTimeout(() => setTold(null), TELL_MS)
    return () => window.clearTimeout(id)
  }, [told])

  // The first tower stands in the middle; the wheel peeks in from the side.
  const first = stands.length > 1 && stands[0].key === 'spin' && !stands[1].locked ? 1 : 0
  const [at, setAt] = useState(first)
  const row = useRef<HTMLUListElement>(null)
  const count = stands.length

  /** The one in the middle stands tall; its neighbours lean back. */
  const focus = useCallback(() => {
    const el = row.current
    if (!el) return
    const middle = el.scrollLeft + el.clientWidth / 2
    let best = 0
    let near = Infinity
    ;[...el.children].forEach((child, i) => {
      const item = child as HTMLElement
      const off = wide
        ? 0
        : (item.offsetLeft + item.clientWidth / 2 - middle) / (item.clientWidth || 1)
      const far = Math.min(1, Math.abs(off))
      if (!wide && Math.abs(off) < near) {
        near = Math.abs(off)
        best = i
      }
      item.style.setProperty('--lean', `${off * 7}deg`)
      item.style.setProperty('--size', String(1 - far * 0.3))
      item.style.setProperty('--fade', String(1 - far * 0.45))
    })
    if (!wide) setAt(best)
  }, [wide])

  const show = useCallback((i: number, behavior: ScrollBehavior) => {
    const el = row.current
    const item = el?.children[i] as HTMLElement | undefined
    if (el && item)
      el.scrollTo?.({ left: item.offsetLeft - (el.clientWidth - item.clientWidth) / 2, behavior })
  }, [])

  useEffect(() => {
    show(first, 'instant')
    focus()
    window.addEventListener('resize', focus)
    return () => window.removeEventListener('resize', focus)
  }, [show, focus, first, count])

  // Someone asks to be played, while the window is on screen and no game is open.
  const busy = playing || wheel.playing
  const awake = stands.filter((s) => !s.asleep && !s.locked).map((s) => s.key)
  const turn = wide
    ? awake.join()
    : stands[at]?.asleep || stands[at]?.locked
      ? ''
      : (stands[at]?.key ?? '')
  useEffect(() => {
    if (reduce || busy || !turn) return
    const keys = turn.split(',') as AnyGame[]
    let n = 0
    const id = window.setInterval(() => {
      const bottom = row.current?.getBoundingClientRect().bottom ?? 0
      if (!document.hidden && bottom > 120) jump(keys[n++ % keys.length])
    }, HOP_MS)
    return () => window.clearInterval(id)
  }, [reduce, busy, turn, jump])

  return (
    <>
      {(count > 0 || locked.length > 0) && (
        <section
          aria-label="Play and win"
          className="front-window relative -mt-5 pb-0.5 pt-7 text-white md:pb-6"
        >
          {festival && <FestivalScene festival={festival} />}
          {['left-[12%]', 'left-[88%]'].map((side) =>
            festival ? (
              festival.hang && (
                <span key={side} aria-hidden className={cn('front-hang', side)}>
                  <img
                    src={festival.hang}
                    alt=""
                    width={72}
                    height={80}
                    className="absolute -left-8.5 top-8.5 max-w-none"
                  />
                </span>
              )
            ) : (
              <span key={side} aria-hidden className={cn('front-hang front-lamp', side)} />
            ),
          )}
          <h2 className="relative px-4 text-center text-[1.3rem] font-extrabold md:text-title lg:text-heading">
            {festival?.hook ?? 'Play, win, then eat!'}
          </h2>
          {shut ? (
            <GameShutter />
          ) : (
            <ul
              ref={row}
              onScroll={focus}
              className="relative mx-auto flex max-w-6xl snap-x snap-mandatory overflow-x-auto px-[17%] [scrollbar-width:none] md:justify-center md:overflow-visible md:px-4"
            >
              {stands.map((s, i) => (
                <li
                  key={s.key}
                  className="flex shrink-0 basis-full snap-center flex-col items-center pt-11 md:max-w-72 md:shrink md:basis-0 md:grow md:pt-14"
                >
                  <button
                    type="button"
                    onClick={s.play}
                    // The button on its card does the same and is the one read out.
                    tabIndex={-1}
                    aria-hidden
                    className="origin-bottom [transform:rotate(var(--lean,0deg))_scale(var(--size,1))] md:[zoom:.94] lg:[zoom:1.2]"
                  >
                    <GameCharacter
                      game={s.key}
                      asleep={s.asleep}
                      locked={s.locked}
                      wear={s.asleep || s.locked ? undefined : festival?.wear}
                      say={s.say}
                      hop={!s.locked && hops?.key === s.key ? hops.n : 0}
                      shake={s.locked && hops?.key === s.key ? hops.n : 0}
                      delay={0.3 + i * 0.1}
                    />
                  </button>
                  <motion.div
                    initial={reduce ? false : { y: 50 }}
                    animate={{ y: 0 }}
                    transition={{
                      delay: 0.4 + i * 0.07,
                      type: 'spring',
                      stiffness: 300,
                      damping: 20,
                    }}
                    className="relative z-[3] mt-4 flex w-[98%] items-center gap-2.5 rounded-2xl bg-front-cream py-2 pl-3.5 pr-2 text-front-deep opacity-[var(--fade,1)] shadow-[0_5px_0_rgba(58,15,26,.35)] md:w-[calc(100%-14px)] md:grow md:flex-col md:items-stretch md:p-3 md:text-center"
                  >
                    <div
                      className={cn('min-w-0 flex-1', s.locked && 'self-center py-1.5 text-center')}
                    >
                      <h3 className="text-body-lg font-extrabold leading-tight">{s.name}</h3>
                      <p className="text-small leading-tight">{s.line}</p>
                    </div>
                    {!s.locked && (
                      <button
                        type="button"
                        onClick={s.play}
                        aria-label={`${s.name}: ${s.action}`}
                        className={cn(
                          'min-h-12 shrink-0 rounded-xl px-4 text-body font-extrabold outline-none transition-[transform,box-shadow] focus-visible:ring-2 focus-visible:ring-front-deep',
                          s.asleep
                            ? 'bg-front-sand text-front-deep'
                            : 'bg-front-main text-white shadow-[0_4px_0_var(--front-main-edge)] active:translate-y-[3px] active:shadow-[0_1px_0_var(--front-main-edge)]',
                        )}
                      >
                        {s.action}
                      </button>
                    )}
                  </motion.div>
                </li>
              ))}
            </ul>
          )}
          {count > 1 ? (
            <div
              className={cn(
                'relative mx-auto flex w-max justify-center md:hidden',
                festival ? 'my-2 rounded-full bg-black/40 px-1.5' : 'mt-1',
              )}
            >
              {stands.map((s, i) => (
                <button
                  key={s.key}
                  type="button"
                  aria-label={s.name}
                  aria-current={i === at}
                  onClick={() => show(i, reduce ? 'instant' : 'smooth')}
                  className="grid h-7 w-8 place-items-center"
                >
                  <span
                    className={cn(
                      'h-2 rounded-full transition-[width]',
                      i === at ? 'w-6 bg-white' : 'w-2 bg-white/55',
                    )}
                  />
                </button>
              ))}
            </div>
          ) : (
            !shut && <div className="h-5 md:hidden" />
          )}
        </section>
      )}
      {wheel.dialog}
      {dialog}
    </>
  )
}
