import { useEffect, useId, useRef } from 'react'
import { animate, motion, useMotionValue, useReducedMotion, useTransform } from 'framer-motion'
import { cn } from '@/utils/cn'
import { BOX, CENTRE, type Slice } from '../wheel'

const BULBS = Array.from({ length: 16 }, (_, i) => {
  const t = (i * 22.5 * Math.PI) / 180
  return { x: CENTRE + 152 * Math.sin(t), y: CENTRE - 152 * Math.cos(t) }
})
const SPIN_SECONDS = 4.8
const TURNS = 6

interface SpinnerWheelProps {
  slices: Slice[]
  /** What is on it, for people who can not see it. */
  label: string
  /** Index of the slice won; when set, the wheel turns to it. Null between spins. */
  resultIndex?: number | null
  onRest?: () => void
  /** Each time a slice passes the pointer. */
  onTick?: () => void
  className?: string
}

/**
 * The festive wheel: gold rim with blinking bulbs, a red pointer that kicks as
 * the slices pass. Fills the width it is given. The server picks the prize;
 * this only turns to it.
 */
export function SpinnerWheel({ slices, label, resultIndex = null, onRest, onTick, className }: SpinnerWheelProps) {
  const reduce = useReducedMotion()
  const id = useId()
  const step = 360 / Math.max(1, slices.length)
  const spinning = resultIndex !== null

  const rotation = useMotionValue(0)
  // Degrees since the last slice edge passed the pointer: it kicks for the first few.
  const kick = useTransform(rotation, (deg) => {
    const past = deg % step
    return deg > 0 && rotation.isAnimating() && past < 7 ? -((7 - past) / 7) * 22 : 0
  })

  const handlers = useRef({ onRest, onTick })
  useEffect(() => {
    handlers.current = { onRest, onTick }
  })

  useEffect(() => {
    if (resultIndex === null) return
    // On from where it stands: "1 more spin" turns the same wheel again.
    const from = rotation.get()
    const target = Math.ceil(from / 360) * 360 + 360 * TURNS + 360 - (resultIndex * step + step / 2)
    if (reduce) {
      rotation.set(target)
      handlers.current.onRest?.()
      return
    }
    let edge = Math.floor(from / step)
    const spin = animate(rotation, target, {
      duration: SPIN_SECONDS,
      ease: [0.16, 1, 0.3, 1],
      onUpdate: (deg) => {
        const now = Math.floor(deg / step)
        if (now !== edge) handlers.current.onTick?.()
        edge = now
      },
      onComplete: () => handlers.current.onRest?.(),
    })
    return () => spin.stop()
  }, [resultIndex, step, reduce, rotation])

  return (
    // The pointer stands above the rim, so the box is a little taller than the wheel.
    <div className={cn('relative aspect-[330/352]', className)} role="img" aria-label={`Prize wheel: ${label}`}>
      <svg viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-x-0 bottom-0 w-full" aria-hidden>
        <defs>
          <radialGradient id={`${id}rim`} cx="35%" cy="30%" r="80%">
            <stop offset="0" stopColor="#FFF1B8" />
            <stop offset=".5" stopColor="#F2B933" />
            <stop offset="1" stopColor="#A9670C" />
          </radialGradient>
        </defs>
        <circle cx={CENTRE} cy={CENTRE} r="164" fill="#5A3507" />
        <circle cx={CENTRE} cy={CENTRE} r="160" fill={`url(#${id}rim)`} />
      </svg>

      <motion.svg viewBox={`0 0 ${BOX} ${BOX}`} style={{ rotate: rotation }} className="absolute inset-x-0 bottom-0 w-full" aria-hidden>
        {slices.map((s) => (
          <g key={s.key}>
            <path d={s.path} fill={s.fill} stroke="#FFF3D1" strokeWidth="2" />
            {s.gift ? (
              <g transform={`rotate(${s.middle} ${CENTRE} ${CENTRE}) translate(${CENTRE} 62)`}>
                <rect x="-17" y="-6" width="34" height="24" rx="3" fill="#FFFFFF" />
                <rect x="-20" y="-13" width="40" height="10" rx="3" fill="#FFE9B8" />
                <rect x="-4" y="-13" width="8" height="31" fill="#E8A21C" />
                <path d="M0-13c-4-12-18-10-14-2 2 3 9 2 14 2 5 0 12 1 14-2 4-8-10-10-14 2" fill="none" stroke="#E8A21C" strokeWidth="4" />
              </g>
            ) : (
            <g transform={`rotate(${s.middle} ${CENTRE} ${CENTRE})`} fill={s.ink} textAnchor="middle" fontWeight="800">
              <text x={CENTRE} y={s.bottom ? 58 : 66} fontSize={s.topSize}>
                {s.top}
              </text>
              <text x={CENTRE} y="77" fontSize={s.bottomSize}>
                {s.bottom}
              </text>
            </g>
            )}
          </g>
        ))}
      </motion.svg>

      <svg viewBox={`0 0 ${BOX} ${BOX}`} className="absolute inset-x-0 bottom-0 w-full" aria-hidden>
        <defs>
          <linearGradient id={`${id}gloss`} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="#FFFFFF" stopOpacity=".28" />
            <stop offset=".5" stopColor="#FFFFFF" stopOpacity="0" />
          </linearGradient>
          <radialGradient id={`${id}hub`} cx="35%" cy="30%" r="75%">
            <stop offset="0" stopColor="#FFF6D0" />
            <stop offset=".55" stopColor="#FAC83A" />
            <stop offset="1" stopColor="#C88A12" />
          </radialGradient>
        </defs>
        <circle cx={CENTRE} cy={CENTRE} r="144" fill={`url(#${id}gloss)`} />
        {BULBS.map((b, i) => (
          <circle
            key={i}
            cx={b.x}
            cy={b.y}
            r="4.5"
            fill="#FFF4C2"
            style={{ animationDuration: spinning ? '0.25s' : '1.1s', animationDelay: i % 2 ? (spinning ? '0.12s' : '0.55s') : '0s' }}
            className="motion-safe:animate-[bulb_1.1s_steps(1)_infinite]"
          />
        ))}
        <circle cx={CENTRE} cy={CENTRE} r="34" fill={`url(#${id}hub)`} stroke="#FFFFFF" strokeWidth="4" />
        <text x={CENTRE} y={CENTRE + 5} textAnchor="middle" fontSize="14" fontWeight="800" fill="#2A1600">
          LISTEE
        </text>
      </svg>

      <motion.svg
        viewBox="0 0 48 60"
        style={{ rotate: kick, originX: 0.5, originY: 0.3 }}
        className="absolute left-1/2 top-0 -ml-[6.65%] w-[13.3%]"
        aria-hidden
      >
        <path d="M24 58L6 18a18 18 0 1136 0z" fill="var(--primary)" stroke="#FFFFFF" strokeWidth="3" strokeLinejoin="round" />
        <circle cx="24" cy="18" r="6" fill="#FFFFFF" />
      </motion.svg>
    </div>
  )
}
