import { useCallback, useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import { FestivalScene } from '@/features/businesses/components/FestivalWindow'
import type { Festival } from '@/features/businesses/festivals'
import { publicBusinessKeys } from '@/features/businesses/hooks/usePublicBusiness'
import type { PrizesLeft, PublicBusiness, SpinState } from '@/features/businesses/publicTypes'
import { useSpinPlay } from '@/features/spinner/useSpinPlay'
import { useIsMobile } from '@/hooks/useIsMobile'
import { cn } from '@/utils/cn'
import { whenText } from '@/utils/timeLeft'
import { GAME_WORDS, SPIN_LINE, hoursLine, prizeLine } from '../gameLooks'
import type { AnyGame, ShopGame } from '../types'
import { useGamePlay } from '../useGamePlay'
import { GameCharacter } from './GameCharacter'
import { StandCard } from './StandCard'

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
  /** When it stops. */
  endsAt?: string | null
  /** While it waits: when it opens. */
  opensAt?: string | null
  left?: PrizesLeft | null
  play: () => void
}

interface GameWindowProps {
  business: PublicBusiness
  spin: SpinState
  games: ShopGame[]
  festival: Festival | null
  tableId: string | null
}

/**
 * The shop window: the wheel first, then the games running here, as characters.
 * One at a time on a phone, side by side from a tablet up. A game not open yet
 * sleeps until the one before it is won; one whose shop is shut or that
 * has no prize at this hour sleeps till it opens, with the clock to it. What is off is not shown at all.
 */
export function GameWindow({ business, spin, games, festival, tableId }: GameWindowProps) {
  const reduce = useReducedMotion()
  const wide = !useIsMobile()
  // The wheel stands right here, so it does not open over the window by itself.
  const wheel = useSpinPlay({ business, spin, tableId, offer: false })
  const { play, open, done, playing, dialog } = useGamePlay(business.slug, business.name, games)
  // A game's time is over: the server says what still runs.
  const queryClient = useQueryClient()
  const refresh = () =>
    void queryClient.invalidateQueries({ queryKey: publicBusinessKeys.profile(business.slug) })
  const [told, setTold] = useState<AnyGame | null>(null)
  const [hops, setHops] = useState<{ key: AnyGame; n: number } | null>(null)
  const jump = useCallback((key: AnyGame) => setHops((h) => ({ key, n: (h?.n ?? 0) + 1 })), [])

  const hours = hoursLine(business.openingTime, business.closingTime)

  /** Nothing to play now: it sleeps, with the clock to its opening. */
  const waiting = (s: Pick<Stand, 'key' | 'name' | 'line' | 'opensAt'>): Stand => ({
    ...s,
    action: '',
    say: told === s.key ? 'Not yet…' : 'Zzz…',
    asleep: true,
    play: () => {
      setTold(s.key)
      jump(s.key)
    },
  })

  const stands: Stand[] = games.map((g, i) => {
    if (g.nextAt)
      return waiting({ key: g.game, name: g.name, line: `Opens ${whenText(g.nextAt)}`, opensAt: g.nextAt })
    const asleep = !open.has(g.game)
    const won = g.won || done.includes(g.game)
    const before = games[i - 1]?.name
    return {
      key: g.game,
      name: g.name,
      line: asleep
        ? `Win ${before} to wake it`
        : g.doneToday
          ? 'Prize taken. Next one tomorrow'
          : prizeLine(g.prizes, g.safe.find((s) => s.prize)?.at),
      action: asleep ? 'Wake up' : won ? 'Again' : 'Play',
      say: asleep
        ? told === g.game
          ? `Win ${before} first…`
          : 'Zzz…'
        : won
          ? g.doneToday
            ? 'Play for fun?'
            : 'Win again?'
          : (festival?.say[(i + 1) % 2] ?? GAME_WORDS[g.game].say),
      asleep,
      endsAt: g.doneToday ? null : g.endsAt,
      left: asleep || g.doneToday ? null : g.left,
      play: () => {
        if (!asleep) return play(g)
        setTold(g.game)
        jump(g.game)
      },
    }
  })
  if (spin.available || wheel.keptTill) {
    const [line, action, say] = wheel.used
      ? ['New free spin tomorrow', 'See wheel', 'Come back tomorrow!']
      : wheel.keptTill
        ? [`Your box is kept till ${wheel.keptTill}`, 'Open box', 'Your box is still locked!']
        : [SPIN_LINE, 'Spin', festival?.say[0] ?? 'Give me a spin!']
    stands.unshift({
      key: 'spin',
      name: 'Spin & Win',
      line,
      action,
      say,
      asleep: false,
      // Nothing to hurry for once today's spin is done; a kept box has its own time.
      endsAt: wheel.used || wheel.keptTill ? null : spin.endsAt,
      left: wheel.used || wheel.keptTill ? null : spin.left,
      play: wheel.play,
    })
  } else if (spin.opensAt) {
    stands.unshift(
      waiting({ key: 'spin', name: 'Spin & Win', line: `Opens ${whenText(spin.opensAt)}`, opensAt: spin.opensAt }),
    )
  }

  useEffect(() => {
    if (!told) return
    const id = window.setTimeout(() => setTold(null), TELL_MS)
    return () => window.clearTimeout(id)
  }, [told])

  const [at, setAt] = useState(0)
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
    show(0, 'instant')
    focus()
    window.addEventListener('resize', focus)
    return () => window.removeEventListener('resize', focus)
  }, [show, focus, count])

  // Someone asks to be played, while the window is on screen and no game is open.
  const busy = playing || wheel.playing
  const awake = stands.filter((s) => !s.asleep).map((s) => s.key)
  const turn = wide
    ? awake.join()
    : stands[at]?.asleep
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
      {count > 0 && (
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
                    wear={s.asleep ? undefined : festival?.wear}
                    say={s.say}
                    hop={hops?.key === s.key ? hops.n : 0}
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
                  className="relative z-[3] mt-4 flex w-[98%] opacity-[var(--fade,1)] md:w-[calc(100%-14px)] md:grow"
                >
                  <StandCard
                    name={s.name}
                    line={s.line}
                    hours={hours}
                    action={s.action}
                    endsAt={s.endsAt}
                    opensAt={s.opensAt}
                    left={s.left}
                    asleep={s.asleep}
                    onOver={refresh}
                    onPlay={s.play}
                    className="w-full shadow-[0_5px_0_rgba(58,15,26,.35)] md:flex-col md:items-stretch md:p-3 md:text-center"
                  />
                </motion.div>
              </li>
            ))}
          </ul>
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
            <div className="h-5 md:hidden" />
          )}
        </section>
      )}
      {wheel.dialog}
      {dialog}
    </>
  )
}
