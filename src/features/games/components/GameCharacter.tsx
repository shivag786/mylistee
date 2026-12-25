import { useEffect, useLayoutEffect, useMemo, useRef, type CSSProperties } from 'react'
import { motion, useAnimate, useReducedMotion } from 'framer-motion'
import type { Wear } from '@/features/businesses/festivals'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { boxSlices } from '@/features/spinner/wheel'
import { cn } from '@/utils/cn'
import { EXTRA, LAYERS, RX, RY, paintLayer, reseed } from '../engine/food'
import { GAME_FACE } from '../gameLooks'
import type { AnyGame } from '../types'
import { GameFace } from './GameFace'
import { GameLock } from './GameLock'

const HEIGHT = 158
/** Lower where a hat goes on top, so the bubble keeps its place. */
const HEIGHT_UNDER = { top: 113, ear: 146, eyes: HEIGHT, side: HEIGHT, hand: HEIGHT }
/** Room under a layer for what hangs over its edge. */
const BELOW = 58
/** Falls like a thing with weight: down, and two small bounces. */
const bounce = (t: number) => {
  const n = 7.5625
  const d = 2.75
  if (t < 1 / d) return n * t * t
  if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75
  if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375
  return n * (t -= 2.625 / d) * t + 0.984375
}

interface GameCharacterProps {
  game: AnyGame
  /** Not open yet: eyes shut, breathing. */
  asleep?: boolean
  /** No prize: grey, with a lock; each new number rattles it. */
  locked?: boolean
  shake?: number
  /** What it wears for a festival. */
  wear?: Wear
  /** What it says in the bubble; empty = no bubble. */
  say: string
  /** Each new number makes it jump (a sleeping one only stirs). */
  hop?: number
  /** Seconds before its layers fall in, when the page opens. */
  delay?: number
}

/** A game as someone alive: the same food the game is played with, with a face. */
export function GameCharacter({
  game,
  asleep = false,
  locked = false,
  shake = 0,
  wear,
  say,
  hop = 0,
  delay = 0,
}: GameCharacterProps) {
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<HTMLSpanElement>()

  useEffect(() => {
    if (!hop || reduce || !scope.current) return
    if (asleep) {
      void animate(scope.current, { x: [0, -5, 5, -3, 0] }, { duration: 0.45 })
      return
    }
    if (game === 'spin') {
      void animate(scope.current, { rotate: [0, -9, 7, -4, 0] }, { duration: 0.9 })
      return
    }
    // The layers open up in the air and land on each other again.
    scope.current.querySelectorAll<HTMLElement>('[data-lift]').forEach((el) => {
      const up = -(Number(el.dataset.lift) * 7 + 10)
      void animate(
        el,
        { y: [0, 3, up, 0], scaleY: [1, 0.93, 1.03, 1] },
        { duration: 0.95, times: [0, 0.12, 0.37, 1], ease: ['easeOut', 'easeOut', bounce] },
      )
    })
  }, [hop, asleep, game, reduce, scope, animate])

  return (
    <span className="relative block h-40 w-50">
      {say && (
        <motion.span
          key={say}
          initial={reduce ? false : { scale: 0.4, x: '-50%' }}
          animate={{ scale: 1, x: '-50%' }}
          transition={{ type: 'spring', stiffness: 420, damping: 16 }}
          className="front-say absolute -top-9 left-1/2 z-10 whitespace-nowrap rounded-2xl bg-white px-3.5 py-1.5 text-caption font-bold text-front-deep"
        >
          {say}
        </motion.span>
      )}
      <span
        ref={scope}
        className={cn('absolute inset-0 block origin-bottom', asleep && 'front-breathe')}
      >
        {game === 'spin' ? (
          <Wheel locked={locked} wear={wear} />
        ) : (
          <Tower game={game} asleep={asleep} locked={locked} wear={wear} delay={delay} />
        )}
        {locked && (
          <GameLock
            shake={shake}
            className="absolute -bottom-2 left-1/2 z-[5] ml-8.5 h-17.5 w-14.5"
          />
        )}
      </span>
    </span>
  )
}

function Wheel({ locked, wear }: { locked: boolean; wear?: Wear }) {
  const slices = useMemo(boxSlices, [])
  return (
    <span className="absolute inset-x-0 -bottom-2 mx-auto block w-41">
      <span className={cn('block', locked && 'front-grey')}>
        <SpinnerWheel slices={slices} label="gifts and extra spins" />
      </span>
      {/* The face covers the hub. */}
      <span className="absolute left-1/2 top-[53.2%] grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-front-gold">
        <GameFace className="w-11" />
      </span>
      {/* The pointer is on its head: no hat for the wheel. */}
      {wear && wear.at !== 'top' && (
        <Worn wear={wear} style={{ left: '50%', ...ON_WHEEL[wear.at] }} />
      )}
    </span>
  )
}

/** Places on the wheel, from its middle. */
const ON_WHEEL: Record<Exclude<Wear['at'], 'top'>, CSSProperties> = {
  eyes: { top: '53.2%', margin: '-25px 0 0 -50px', scale: '.72' },
  side: { top: '50%', margin: '22px 0 0 30px', scale: '.9' },
  ear: { top: '50%', margin: '22px 0 0 30px', scale: '.9' },
  hand: { top: '50%', margin: '-100px 0 0 52px', scale: '.8', rotate: '14deg' },
}

function Worn({ wear, style, lift }: { wear: Wear; style: CSSProperties; lift?: number }) {
  return (
    <img
      src={wear.url}
      alt=""
      data-lift={lift}
      width={wear.width}
      height={wear.height}
      className="pointer-events-none absolute z-[4] max-w-none"
      style={{ width: wear.width, height: wear.height, ...style }}
    />
  )
}

interface TowerProps {
  game: Exclude<AnyGame, 'spin'>
  asleep: boolean
  locked: boolean
  wear?: Wear
  delay: number
}

function Tower({ game, asleep, locked, wear, delay }: TowerProps) {
  const { stack, eyes, drop } = GAME_FACE[game]
  const room = wear ? HEIGHT_UNDER[wear.at] : HEIGHT
  const { scale, pieces, top } = useMemo(() => {
    const total =
      stack.reduce((sum, name) => sum + LAYERS[name], 0) +
      (EXTRA[stack[stack.length - 1]] ?? 0) +
      RY
    const scale = Math.min(1.12, room / total)
    let at = 0
    const pieces = stack.map((name) => {
      const bottom = at
      at += LAYERS[name]
      return { name, bottom }
    })
    return { scale, pieces, top: (total - RY) * scale }
  }, [stack, room])
  const face = (pieces[eyes].bottom + LAYERS[stack[eyes]] / 2) * scale - drop
  const middle = face + 23
  const worn: Record<Wear['at'], CSSProperties> = {
    top: {
      bottom: top - 4,
      marginLeft: -40,
      rotate: '-7deg',
      scale: '.86',
      transformOrigin: '50% 100%',
    },
    ear: { bottom: top - 30, marginLeft: 14, scale: '.8' },
    eyes: { bottom: middle - 25, marginLeft: -50 },
    side: { bottom: middle - 58, marginLeft: 30, scale: '.8' },
    hand: { bottom: middle - 40, marginLeft: 52, rotate: '12deg', zIndex: 0 },
  }

  return (
    <>
      <span
        aria-hidden
        className="absolute -bottom-2 left-1/2 h-6.5 w-50 -translate-x-1/2 rounded-[50%] bg-white shadow-[0_6px_0_#d9c4b4]"
      />
      <span className={cn('absolute inset-0', locked && 'front-grey')}>
        {pieces.map((p, i) => (
          <Layer
            key={`${p.name}-${i}`}
            name={p.name}
            bottom={p.bottom}
            scale={scale}
            lift={i}
            delay={delay + i * 0.09}
          />
        ))}
      </span>
      <span
        data-lift={eyes}
        className="absolute left-1/2 z-[2] -ml-[35px] block w-[70px]"
        style={{ bottom: face }}
      >
        <GameFace asleep={asleep} className="w-[70px]" />
      </span>
      {wear && (
        <Worn
          wear={wear}
          lift={wear.at === 'top' || wear.at === 'ear' ? stack.length : eyes}
          style={{ left: '50%', ...worn[wear.at] }}
        />
      )}
    </>
  )
}

function Layer({
  name,
  bottom,
  scale,
  lift,
  delay,
}: {
  name: string
  bottom: number
  scale: number
  lift: number
  delay: number
}) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const reduce = useReducedMotion()
  const top = LAYERS[name] + RY + (EXTRA[name] ?? 0) + 8
  const width = 2 * RX + 44
  const height = top + BELOW

  useLayoutEffect(() => {
    const el = canvas.current
    const g = el?.getContext('2d')
    if (!el || !g) return
    const sharp = scale * 2
    el.width = Math.ceil(width * sharp)
    el.height = Math.ceil(height * sharp)
    g.scale(sharp, sharp)
    g.translate(width / 2, top)
    reseed()
    paintLayer(g, name)
  }, [name, scale, width, height, top])

  return (
    <motion.canvas
      ref={canvas}
      data-lift={lift}
      aria-hidden
      initial={reduce ? false : { y: -360, rotate: lift % 2 ? 8 : -8 }}
      animate={{ y: 0, rotate: 0 }}
      transition={{ duration: 0.5, delay, ease: bounce }}
      className="absolute left-1/2 block max-w-none"
      style={{
        width: width * scale,
        height: height * scale,
        marginLeft: (-width * scale) / 2,
        bottom: (bottom - BELOW) * scale + 8,
      }}
    />
  )
}
