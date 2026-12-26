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
/** The prize is shown without the 3D box when that has not loaded by now. */
const LONGEST_WAIT_MS = 4000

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
  const given = useRef(false)
  useEffect(() => {
    prize.current = onPrize
  })

  useEffect(() => {
    let gone = false
    loadChest()
      .then(async ({ makeChest }) => {
        if (gone || !canvas.current) return
        const made = await makeChest(canvas.current, reduce, (m) => SOUNDS[m](), () => {
          chest.current?.dispose()
          chest.current = null
          setState('plain')
        })
        if (gone) return made.dispose()
        chest.current = made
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
    if (!opening || given.current) return
    const give = () => {
      if (given.current) return
      given.current = true
      prize.current()
    }
    if (state === 'loading') {
      // The box never came (slow internet): the prize must not wait for it.
      const t = window.setTimeout(() => setState('plain'), LONGEST_WAIT_MS)
      return () => window.clearTimeout(t)
    }
    if (chest.current) {
      chest.current.open(give)
      return
    }
    const t = window.setTimeout(give, 600)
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
      ? 'Unlock it to find out!'
      : shakes > 0
        ? 'Something is inside… shake again'
        : !sound
          ? 'Turn the sound on above'
          : canFeelShake
            ? 'Shake the phone or tap, and listen'
            : 'Tap the box and listen'

  return (
    <div className={cn('relative', className)}>
      {/* A new canvas each time: a disposed one can not draw again. */}
      <canvas key={String(reduce)} ref={canvas} className={cn('absolute inset-0 size-full [mask-image:linear-gradient(transparent,#000_12%,#000_90%,transparent)]', state === 'plain' && 'hidden')} aria-hidden />
      {state === 'loading' && (
        <motion.p
          animate={reduce ? undefined : { opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 1.4, repeat: Infinity }}
          className="absolute inset-0 grid place-items-center text-body font-bold text-stage-gold"
        >
          Bringing your box…
        </motion.p>
      )}
      {state === 'plain' && (
        <motion.span
          initial={reduce ? false : { y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: opening ? 1.15 : 1 }}
          key={shakes}
          className={cn(
            'absolute inset-x-0 mx-auto grid size-36 place-items-center rounded-3xl bg-stage-gold text-stage-ink',
            // Opened, it makes room for the ticket above it.
            opening ? 'bottom-4' : 'inset-y-0 my-auto',
          )}
        >
          {opening ? <Gift className="size-20" aria-hidden /> : <Lock className="size-16" aria-hidden />}
        </motion.span>
      )}
      {!opening && (
        <button
          type="button"
          onClick={rattle}
          disabled={state === 'loading'}
          aria-label="Shake the box"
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
