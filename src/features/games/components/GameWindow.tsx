import { useCallback, useEffect, useRef, useState, type PointerEvent } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { useQueryClient } from '@tanstack/react-query'
import { useNavigate } from 'react-router-dom'
import { ROUTES } from '@/constants/routes'
import { useAuth } from '@/features/auth/hooks/useAuth'
import { FestivalScene } from '@/features/businesses/components/FestivalWindow'
import type { Festival } from '@/features/businesses/festivals'
import { publicBusinessKeys } from '@/features/businesses/hooks/usePublicBusiness'
import type {
  PrizesLeft,
  PublicBusiness,
  SpinState,
  WonReward,
} from '@/features/businesses/publicTypes'
import { useSpinPlay } from '@/features/spinner/useSpinPlay'
import { useWalletRewards } from '@/features/wallet/hooks/useWallet'
import { cn } from '@/utils/cn'
import { whenText } from '@/utils/timeLeft'
import { GAME_TABS, SPIN_LINE, hoursLine, prizeLine } from '../gameLooks'
import type { AnyGame, ShopGame } from '../types'
import { useGamePlay } from '../useGamePlay'
import { GameCharacter } from './GameCharacter'
import { GameTabs, type GameTab } from './GameTabs'
import { StandCard } from './StandCard'
import { WonStrip } from './WonStrip'

/** How often the game on the stage asks to be played. */
const HOP_MS = 4200
/** How long a sleeping game tells what wakes it. */
const TELL_MS = 2400
/** A sideways pull this long (px) turns to the next game. */
const PULL = 40

interface Stand {
  key: AnyGame
  name: string
  line: string
  action: string
  /** In its bubble; empty = no bubble. */
  say: string
  asleep: boolean
  mark: GameTab['mark']
  /** When it stops. */
  endsAt?: string | null
  /** While it waits: when it opens. */
  opensAt?: string | null
  left?: PrizesLeft | null
  /** What was won here today and can still be used. */
  prize?: WonReward | null
  /** Its button. */
  play: () => void
  /** A tap on the game itself, where that is not the button's. */
  poke?: () => void
}

interface GameWindowProps {
  business: PublicBusiness
  spin: SpinState
  games: ShopGame[]
  festival: Festival | null
  tableId: string | null
  /** To the menu, while there is nothing to play. */
  onMenu: () => void
}

/**
 * The shop window: one game on the stage, the wheel first, and a tab for each
 * game running here. A game not open yet sleeps until the one before it is won;
 * one whose shop is shut or that has no prize at this hour sleeps till it opens,
 * with the clock to it. What is off is not shown at all.
 */
export function GameWindow({ business, spin, games, festival, tableId, onMenu }: GameWindowProps) {
  const reduce = useReducedMotion()
  const navigate = useNavigate()
  const { isAuthenticated } = useAuth()
  // The wheel stands right here, so it does not open over the window by itself.
  const wheel = useSpinPlay({ business, spin, tableId, offer: false })
  const { play, open, done, playing, dialog } = useGamePlay(business.slug, business.name, games)
  const usedToday = wheel.used || games.some((g) => g.doneToday)
  const { data: rewards } = useWalletRewards('active', false, isAuthenticated && usedToday)
  // A game's time is over: the server says what still runs.
  const queryClient = useQueryClient()
  const refresh = () => {
    void queryClient.invalidateQueries({ queryKey: publicBusinessKeys.profile(business.slug) })
    void queryClient.invalidateQueries({ queryKey: ['wallet'] })
  }
  const [told, setTold] = useState<AnyGame | null>(null)
  const [hops, setHops] = useState<{ key: AnyGame; n: number } | null>(null)
  const jump = useCallback((key: AnyGame) => setHops((h) => ({ key, n: (h?.n ?? 0) + 1 })), [])
  const [picked, setPicked] = useState<AnyGame | null>(null)

  const hours = hoursLine(business.openingTime, business.closingTime)

  /** The newest prize of this game that can still be used here. */
  const prizeOf = (key: AnyGame): WonReward | null =>
    (isAuthenticated ? (rewards ?? []) : [])
      .filter(
        (r) =>
          r.business.slug === business.slug &&
          (key === 'spin' ? r.source === 'spin' : r.game === key),
      )
      .sort((a, b) => (b.wonAt ?? '').localeCompare(a.wonAt ?? ''))[0] ?? null

  const stir = (key: AnyGame) => () => {
    setTold(key)
    jump(key)
  }

  /** Nothing to play now: it sleeps, with the clock to its opening. */
  const waiting = (s: Pick<Stand, 'key' | 'name' | 'line' | 'opensAt'>): Stand => ({
    ...s,
    action: 'See the menu',
    say: told === s.key ? 'Not yet…' : 'Zzz…',
    asleep: true,
    mark: 'asleep',
    play: onMenu,
    poke: stir(s.key),
  })

  const stands: Stand[] = games.map((g, i) => {
    if (g.nextAt)
      return waiting({
        key: g.game,
        name: g.name,
        line: `Opens ${whenText(g.nextAt)}`,
        opensAt: g.nextAt,
      })
    const before = games[i - 1]
    if (!open.has(g.game) && before) {
      // The first one still to be won on the way here.
      const first = games.slice(0, i).findLast((b) => open.has(b.game)) ?? before
      return {
        key: g.game,
        name: g.name,
        line: `Win ${before.name} to wake it`,
        action: `Play ${GAME_TABS.find((t) => t.game === first.game)?.label ?? first.name} first`,
        say: told === g.game ? `Win ${before.name} first…` : 'Zzz…',
        asleep: true,
        mark: 'asleep',
        endsAt: g.endsAt,
        play: () => setPicked(first.game),
        poke: stir(g.game),
      }
    }
    const won = g.won || done.includes(g.game)
    return {
      key: g.game,
      name: g.name,
      line: g.doneToday
        ? 'Prize taken. Next one tomorrow'
        : prizeLine(g.prizes, g.safe.find((s) => s.prize)?.at),
      action: won ? 'Play again' : 'Play',
      say: festival?.say[(i + 1) % 2] ?? '',
      asleep: false,
      mark: won ? 'won' : null,
      endsAt: g.doneToday ? null : g.endsAt,
      left: g.doneToday ? null : g.left,
      prize: g.doneToday ? prizeOf(g.game) : null,
      play: () => play(g),
    }
  })
  if (spin.available || wheel.keptTill) {
    const prize = wheel.used ? prizeOf('spin') : null
    const [line, action] = wheel.used
      ? ['New free spin tomorrow', prize ? 'See my prize' : 'See wheel']
      : wheel.keptTill
        ? [`Your box is kept till ${wheel.keptTill}`, 'Open box']
        : [SPIN_LINE, 'Spin now']
    stands.unshift({
      key: 'spin',
      name: 'Spin & Win',
      line,
      action,
      say: wheel.used ? '' : (festival?.say[0] ?? ''),
      asleep: false,
      mark: wheel.used ? 'won' : null,
      // Nothing to hurry for once today's spin is done; a kept box has its own time.
      endsAt: wheel.used || wheel.keptTill ? null : spin.endsAt,
      left: wheel.used || wheel.keptTill ? null : spin.left,
      prize,
      play: prize ? () => navigate(ROUTES.wallet) : wheel.play,
      poke: wheel.play,
    })
  } else if (spin.opensAt) {
    stands.unshift(
      waiting({
        key: 'spin',
        name: 'Spin & Win',
        line: `Opens ${whenText(spin.opensAt)}`,
        opensAt: spin.opensAt,
      }),
    )
  }

  useEffect(() => {
    if (!told) return
    const id = window.setTimeout(() => setTold(null), TELL_MS)
    return () => window.clearTimeout(id)
  }, [told])

  // One that was switched off while it was on the stage makes room for the first.
  const at = Math.max(
    0,
    stands.findIndex((s) => s.key === picked),
  )
  const now = stands.at(at)
  const stage = useRef<HTMLElement>(null)
  // Where the finger went down on the game, and if it pulled since: a pull ends in a click too, which does not play.
  const from = useRef<{ x: number; y: number } | null>(null)
  const pulled = useRef(false)

  function press(e: PointerEvent) {
    from.current = { x: e.clientX, y: e.clientY }
    pulled.current = false
  }
  function letGo(e: PointerEvent) {
    if (!from.current) return
    const x = e.clientX - from.current.x
    const y = e.clientY - from.current.y
    from.current = null
    if (Math.abs(x) < PULL || Math.abs(x) < Math.abs(y)) return
    pulled.current = true
    const next = stands[at + (x < 0 ? 1 : -1)]
    if (next) setPicked(next.key)
  }

  // It asks to be played, while the window is on screen and no game is open.
  const busy = playing || wheel.playing
  const awake = now && !now.asleep ? now.key : null
  useEffect(() => {
    if (reduce || busy || !awake) return
    const id = window.setInterval(() => {
      const bottom = stage.current?.getBoundingClientRect().bottom ?? 0
      if (!document.hidden && bottom > 120) jump(awake)
    }, HOP_MS)
    return () => window.clearInterval(id)
  }, [reduce, busy, awake, jump])

  return (
    <>
      {now && (
        <section
          ref={stage}
          aria-label="Play and win"
          className="front-window relative -mt-5 px-4 pb-4 pt-8 text-white md:px-6 md:pb-10 md:pt-14"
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
          <div className="relative mx-auto max-w-225">
            {!festival && <h2 className="sr-only">Play and win</h2>}
            <StandCard
              greeting={festival?.hook}
              name={now.name}
              line={now.line}
              hours={hours}
              action={now.action}
              endsAt={now.endsAt}
              opensAt={now.opensAt}
              left={now.left}
              won={now.prize && <WonStrip key={now.prize.id} prize={now.prize} onOver={refresh} />}
              onOver={refresh}
              onPlay={now.play}
              art={
                <div
                  onPointerDown={press}
                  onPointerUp={letGo}
                  className="relative touch-pan-y select-none pt-2"
                >
                  <motion.button
                    key={now.key}
                    type="button"
                    onClick={() => !pulled.current && (now.poke ?? now.play)()}
                    // The button under it does the same and is the one read out.
                    tabIndex={-1}
                    aria-hidden
                    initial={reduce || !picked ? false : { scale: 0.75 }}
                    animate={{ scale: 1 }}
                    transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                    className="mx-auto flex h-57 items-end justify-center pb-2.5 max-md:[@media(max-height:760px)]:h-43 md:h-76"
                  >
                    {/* A bubble needs room over its head. */}
                    <span
                      className={
                        now.say
                          ? '[zoom:1.15] max-md:[@media(max-height:760px)]:[zoom:.82] md:[zoom:1.5]'
                          : '[zoom:1.32] max-md:[@media(max-height:760px)]:[zoom:.98] md:[zoom:1.75]'
                      }
                    >
                      <GameCharacter
                        game={now.key}
                        asleep={now.asleep}
                        wear={now.asleep ? undefined : festival?.wear}
                        say={now.say}
                        hop={hops?.key === now.key ? hops.n : 0}
                        delay={picked ? 0 : 0.3}
                      />
                    </span>
                  </motion.button>
                </div>
              }
              tabs={
                stands.length > 1 && (
                  <GameTabs tabs={stands} value={now.key} onChange={setPicked} className="mt-4" />
                )
              }
            />
          </div>
        </section>
      )}
      {wheel.dialog}
      {dialog}
    </>
  )
}
