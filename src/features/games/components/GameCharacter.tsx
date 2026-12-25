import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { motion, useAnimate, useReducedMotion } from 'framer-motion'
import { SpinnerWheel } from '@/features/spinner/components/SpinnerWheel'
import { boxSlices } from '@/features/spinner/wheel'
import { cn } from '@/utils/cn'
import { EXTRA, LAYERS, RX, RY, paintLayer, reseed } from '../engine/food'
import { GAME_FACE } from '../gameLooks'
import type { AnyGame } from '../types'

const HEIGHT = 158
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
  /** What it says in the bubble. */
  say: string
  /** Each new number makes it jump (a sleeping one only stirs). */
  hop?: number
  /** Seconds before its layers fall in, when the page opens. */
  delay?: number
}

/** A game as someone alive: the same food the game is played with, with a face. */
export function GameCharacter({ game, asleep = false, say, hop = 0, delay = 0 }: GameCharacterProps) {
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
      <motion.span
        key={say}
        initial={reduce ? false : { scale: 0.4, x: '-50%' }}
        animate={{ scale: 1, x: '-50%' }}
        transition={{ type: 'spring', stiffness: 420, damping: 16 }}
        className="front-say absolute -top-9 left-1/2 z-10 whitespace-nowrap rounded-2xl bg-white px-3.5 py-1.5 text-caption font-bold text-front-deep"
      >
        {say}
      </motion.span>
      <span ref={scope} className={cn('absolute inset-0 block origin-bottom', asleep && 'front-breathe')}>
        {game === 'spin' ? <Wheel /> : <Tower game={game} asleep={asleep} delay={delay} />}
      </span>
    </span>
  )
}

function Wheel() {
  const slices = useMemo(boxSlices, [])
  return (
    <span className="absolute inset-x-0 -bottom-2 mx-auto block w-41">
      <SpinnerWheel slices={slices} label="gifts and extra spins" />
      {/* The face covers the hub. */}
      <span className="absolute left-1/2 top-[53.2%] grid size-11 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-front-gold">
        <Face className="w-11" />
      </span>
    </span>
  )
}

function Tower({ game, asleep, delay }: { game: Exclude<AnyGame, 'spin'>; asleep: boolean; delay: number }) {
  const { stack, eyes, drop } = GAME_FACE[game]
  const { scale, pieces } = useMemo(() => {
    const total = stack.reduce((sum, name) => sum + LAYERS[name], 0) + (EXTRA[stack[stack.length - 1]] ?? 0) + RY
    const scale = Math.min(1.12, HEIGHT / total)
    let at = 0
    const pieces = stack.map((name) => {
      const bottom = at
      at += LAYERS[name]
      return { name, bottom }
    })
    return { scale, pieces }
  }, [stack])

  return (
    <>
      <span aria-hidden className="absolute -bottom-2 left-1/2 h-6.5 w-50 -translate-x-1/2 rounded-[50%] bg-white shadow-[0_6px_0_#d9c4b4]" />
      {pieces.map((p, i) => (
        <Layer key={`${p.name}-${i}`} name={p.name} bottom={p.bottom} scale={scale} lift={i} delay={delay + i * 0.09} />
      ))}
      <span
        data-lift={eyes}
        className="absolute left-1/2 z-[2] -ml-[35px] block w-[70px]"
        style={{ bottom: (pieces[eyes].bottom + LAYERS[stack[eyes]] / 2) * scale - drop }}
      >
        <Face asleep={asleep} className="w-[70px]" />
      </span>
    </>
  )
}

function Layer({ name, bottom, scale, lift, delay }: { name: string; bottom: number; scale: number; lift: number; delay: number }) {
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
      style={{ width: width * scale, height: height * scale, marginLeft: (-width * scale) / 2, bottom: (bottom - BELOW) * scale + 8 }}
    />
  )
}

/** Two eyes and a smile. Awake, the eyes blink and follow the finger. */
function Face({ asleep = false, className }: { asleep?: boolean; className?: string }) {
  const svg = useRef<SVGSVGElement>(null)
  const pupils = useRef<SVGGElement>(null)

  useEffect(() => {
    if (asleep) return
    const look = (e: PointerEvent) => {
      const box = svg.current?.getBoundingClientRect()
      if (!box || !pupils.current || box.bottom < 0) return
      const dx = e.clientX - box.x - box.width / 2
      const dy = e.clientY - box.y - box.height / 2
      const far = Math.hypot(dx, dy) || 1
      pupils.current.style.transform = `translate(${(dx / far) * 4}px, ${(dy / far) * 4}px)`
    }
    window.addEventListener('pointermove', look, { passive: true })
    return () => window.removeEventListener('pointermove', look)
  }, [asleep])

  return (
    <svg ref={svg} viewBox="-35 -23 70 46" aria-hidden className={cn('block overflow-visible', className)}>
      {asleep ? (
        <path d="M-26 0q9 7 18 0M8 0q9 7 18 0" fill="none" stroke="#2a0a12" strokeWidth="3.5" strokeLinecap="round" />
      ) : (
        <g className="front-blink">
          <circle cx="-17" r="10.5" fill="#fff" />
          <circle cx="17" r="10.5" fill="#fff" />
          <g ref={pupils} className="transition-transform duration-200">
            <circle cx="-17" r="5.3" fill="#2a0a12" />
            <circle cx="17" r="5.3" fill="#2a0a12" />
            <circle cx="-15" cy="-2" r="1.7" fill="#fff" />
            <circle cx="19" cy="-2" r="1.7" fill="#fff" />
          </g>
        </g>
      )}
      <path d={asleep ? 'M-4 13h8' : 'M-7 11q7 8 14 0'} fill="none" stroke="#2a0a12" strokeWidth="3.2" strokeLinecap="round" />
    </svg>
  )
}
