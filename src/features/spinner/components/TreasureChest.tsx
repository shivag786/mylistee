import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Gift, Lock, Vibrate } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Chest } from '../chest/chest3d'
import { loadChest } from '../chest/loadChest'
import { spinRattle, spinTick, spinUnlock, useSpinFeedback } from '../spinFeedback'
import { canFeelShake, useShake } from '../useShake'

const SOUNDS = { land: spinTick, rattle: spinRattle, turn: spinUnlock, unlock: spinUnlock }
/** Shaken this often, the customer is told how to look inside. */
const ENOUGH = 3

/**
 * The locked treasure chest. Until it opens it can be shaken — the phone, or a
 * tap on the box — and something inside is heard. When `opening` turns true the key turns and the
 * lid lifts; `onPrize` runs as the prize should rise out. On a phone that can
 * not draw 3D (or when it does not load) a gift stands in, and the game goes on.
 */
export function TreasureChest({
  opening,
  paused,
  onPrize,
  className,
}: {
  opening: boolean
  /** Something is asked on top of the box: moving the phone does nothing. */
  paused: boolean
  onPrize: () => void
  className?: string
}) {
  const reduce = Boolean(useReducedMotion())
  const canvas = useRef<HTMLCanvasElement>(null)
  const chest = useRef<Chest | null>(null)
  const sound = useSpinFeedback('sound')
  const [shakes, setShakes] = useState(0)
  const [state, setState] = useState<'loading' | 'ready' | 'plain'>('loading')
  const prize = useRef(onPrize)
  useEffect(() => {
    prize.current = onPrize
  })

  useEffect(() => {
    let gone = false
    loadChest()
      .then(({ makeChest }) => {
        if (gone || !canvas.current) return
        chest.current = makeChest(canvas.current, reduce, (m) => SOUNDS[m]())
        setState('ready')
      })
      .catch(() => !gone && setState('plain'))
    return () => {
      gone = true
      chest.current?.dispose()
      chest.current = null
    }
  }, [reduce])

  useEffect(() => {
    if (!opening || state === 'loading') return
    if (chest.current) {
      chest.current.open(() => prize.current())
      return
    }
    const t = window.setTimeout(() => prize.current(), 600)
    return () => window.clearTimeout(t)
  }, [opening, state])

  function rattle() {
    chest.current?.shake()
    spinRattle()
    setShakes((n) => n + 1)
  }
  useShake(rattle, !opening && !paused && state !== 'loading')
  const hint =
    shakes >= ENOUGH
      ? 'Taala kholo, tab pata chalega!'
      : shakes > 0
        ? 'Andar kuch to hai… phir hilao'
        : !sound
          ? 'Upar se awaaz chalu karo'
          : canFeelShake
            ? 'Phone hilao ya chhuo, awaaz suno'
            : 'Box chhuo, andar ki awaaz suno'

  return (
    <div className={cn('relative', className)}>
      {/* A new canvas each time: a disposed one can not draw again. */}
      <canvas key={String(reduce)} ref={canvas} className={cn('absolute inset-0 size-full [mask-image:linear-gradient(transparent,#000_12%,#000_90%,transparent)]', state === 'plain' && 'hidden')} aria-hidden />
      {state === 'plain' && (
        <motion.span
          initial={reduce ? false : { y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: opening ? 1.15 : 1 }}
          key={shakes}
          className="absolute inset-0 m-auto grid size-36 place-items-center rounded-3xl bg-stage-gold text-stage-ink"
        >
          {opening ? <Gift className="size-20" aria-hidden /> : <Lock className="size-16" aria-hidden />}
        </motion.span>
      )}
      {!opening && (
        <button
          type="button"
          onClick={rattle}
          disabled={state === 'loading'}
          aria-label="Box hilao"
          className="absolute inset-0 flex cursor-pointer items-start justify-center rounded-2xl pt-3 outline-none focus-visible:ring-2 focus-visible:ring-stage-gold"
        >
          {state !== 'loading' && (
            <motion.span
              key={hint}
              initial={reduce ? false : { opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="mx-4 inline-flex items-center gap-2 rounded-full border border-stage-gold/50 bg-stage/80 px-3.5 py-1.5 text-caption font-bold text-stage-gold"
            >
              <motion.span
                animate={reduce ? undefined : { rotate: [0, -18, 18, -12, 0] }}
                transition={{ duration: 0.5, repeat: Infinity, repeatDelay: 1.6 }}
                className="shrink-0"
              >
                <Vibrate className="size-5" aria-hidden />
              </motion.span>
              {hint}
            </motion.span>
          )}
        </button>
      )}
    </div>
  )
}
