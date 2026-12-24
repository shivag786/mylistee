import { useEffect, useRef, useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { Gift, Lock } from 'lucide-react'
import { cn } from '@/utils/cn'
import type { Chest } from '../chest/chest3d'
import { loadChest } from '../chest/loadChest'
import { spinTick, spinUnlock } from '../spinFeedback'

/**
 * The locked treasure chest. When `opening` turns true the key turns and the
 * lid lifts; `onPrize` runs as the prize should rise out. On a phone that can
 * not draw 3D (or when it does not load) a gift stands in, and the game goes on.
 */
export function TreasureChest({ opening, onPrize, className }: { opening: boolean; onPrize: () => void; className?: string }) {
  const reduce = Boolean(useReducedMotion())
  const canvas = useRef<HTMLCanvasElement>(null)
  const chest = useRef<Chest | null>(null)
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
        chest.current = makeChest(canvas.current, reduce, (m) => (m === 'land' ? spinTick() : spinUnlock()))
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

  return (
    <div className={cn('relative', className)} role="img" aria-label={opening ? 'The treasure box opens' : 'A locked treasure box'}>
      {/* A new canvas each time: a disposed one can not draw again. */}
      <canvas key={String(reduce)} ref={canvas} className={cn('absolute inset-0 size-full', state === 'plain' && 'hidden')} aria-hidden />
      {state === 'plain' && (
        <motion.span
          initial={reduce ? false : { y: -60, opacity: 0 }}
          animate={{ y: 0, opacity: 1, scale: opening ? 1.15 : 1 }}
          className="absolute inset-0 m-auto grid size-36 place-items-center rounded-3xl bg-stage-gold text-stage-ink"
        >
          {opening ? <Gift className="size-20" aria-hidden /> : <Lock className="size-16" aria-hidden />}
        </motion.span>
      )}
    </div>
  )
}
