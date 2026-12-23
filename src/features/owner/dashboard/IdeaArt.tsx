import { motion, useReducedMotion, type TargetAndTransition, type Transition } from 'framer-motion'
import { cn } from '@/utils/cn'
import type { DailyIdeaKey } from '@/features/owner/types'
import { IDEA_COPY } from './dailyIdeas'

const INK = '#1F2937'

/** The small moving drawing for each daily idea. Decorative; still when motion is reduced. */
export function IdeaArt({ idea, className }: { idea: DailyIdeaKey; className?: string }) {
  const reduce = useReducedMotion()
  const move = (animate: TargetAndTransition, transition: Transition) =>
    reduce
      ? {}
      : { animate, transition: { repeat: Infinity, ease: 'easeInOut' as const, ...transition } }

  return (
    <div className={cn('grid place-items-center overflow-hidden', IDEA_COPY[idea].tint, className)}>
      <svg viewBox="0 0 200 144" className="block h-full max-w-full" aria-hidden>
        {idea === 'qr' && (
          <>
            <path d="M58 128h84l-8-14H66z" fill="#92400E" />
            <rect
              x="62"
              y="18"
              width="76"
              height="98"
              rx="10"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="3"
            />
            <path
              d="M74 32h18v18H74zM108 32h18v18h-18zM74 66h18v18H74z"
              fill="none"
              stroke={INK}
              strokeWidth="5"
            />
            <path d="M106 64h8v8h-8zM118 64h8v8h-8zM106 76h8v8h-8zM118 80h8v8h-8z" fill={INK} />
            <rect x="76" y="96" width="48" height="8" rx="4" fill="#E23744" />
            <motion.rect
              x="66"
              y="30"
              width="68"
              height="4"
              rx="2"
              fill="#E23744"
              {...move({ y: [0, 58, 0] }, { duration: 2.4 })}
            />
          </>
        )}
        {idea === 'bill' && (
          <>
            <motion.g
              {...move({ y: [-34, 0, 0] }, { duration: 2.8, times: [0, 0.45, 1], ease: 'easeOut' })}
            >
              <path
                d="M70 58h60v72l-7.5-6-7.5 6-7.5-6-7.5 6-7.5-6-7.5 6-7.5-6-7.5 6z"
                fill="#FFFFFF"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <rect x="80" y="72" width="40" height="5" rx="2.5" fill="#9CA3AF" />
              <rect x="80" y="84" width="28" height="5" rx="2.5" fill="#9CA3AF" />
              <rect x="80" y="98" width="40" height="9" rx="4.5" fill="#1D4ED8" />
            </motion.g>
            <rect x="48" y="16" width="104" height="46" rx="10" fill={INK} />
            <rect x="62" y="28" width="46" height="14" rx="4" fill="#93C5FD" />
            <circle cx="132" cy="35" r="6" fill="#22C55E" />
            <rect x="62" y="52" width="76" height="5" rx="2.5" fill="#0B1220" />
          </>
        )}
        {idea === 'combo' && (
          <>
            <motion.g
              {...move({ x: [-10, 0, 0, -10] }, { duration: 2.6, times: [0, 0.45, 0.75, 1] })}
            >
              <path d="M34 76a32 28 0 0 1 64 0z" fill="#D97706" />
              <rect x="32" y="78" width="68" height="8" rx="4" fill="#16A34A" />
              <rect x="34" y="88" width="64" height="10" rx="5" fill="#7C2D12" />
              <path d="M34 100h64v4a10 10 0 0 1-10 10H44a10 10 0 0 1-10-10z" fill="#D97706" />
            </motion.g>
            <motion.g
              {...move({ x: [10, 0, 0, 10] }, { duration: 2.6, times: [0, 0.45, 0.75, 1] })}
            >
              <path
                d="M126 50h44l-6 64h-32z"
                fill="#FFFFFF"
                stroke={INK}
                strokeWidth="3"
                strokeLinejoin="round"
              />
              <path d="M129 74h38l-3.5 38h-31z" fill="#F472B6" />
              <path
                d="M148 50l6-28h10"
                fill="none"
                stroke="#E23744"
                strokeWidth="5"
                strokeLinecap="round"
              />
            </motion.g>
            <path d="M112 74v20M102 84h20" stroke={INK} strokeWidth="6" strokeLinecap="round" />
          </>
        )}
        {idea === 'spin' && (
          <>
            <circle cx="100" cy="72" r="58" fill="#F59E0B" />
            <motion.g
              {...move(
                { rotate: [0, 720, 720] },
                { duration: 3.6, times: [0, 0.75, 1], ease: 'easeOut' },
              )}
            >
              <circle cx="100" cy="72" r="50" fill="#FFFFFF" />
              <path d="M100 72V22a50 50 0 0 1 43.3 25z" fill="#E23744" />
              <path d="M100 72l43.3-25a50 50 0 0 1 0 50z" fill="#FDE68A" />
              <path d="M100 72l43.3 25A50 50 0 0 1 100 122z" fill="#7C3AED" />
              <path d="M100 72v50a50 50 0 0 1-43.3-25z" fill="#FDE68A" />
              <path d="M100 72L56.7 97a50 50 0 0 1 0-50z" fill="#0E7490" />
              <path d="M100 72L56.7 47A50 50 0 0 1 100 22z" fill="#FDE68A" />
            </motion.g>
            <circle cx="100" cy="72" r="11" fill={INK} />
            <path d="M100 30L90 8h20z" fill={INK} />
          </>
        )}
        {idea === 'whatsapp' && (
          <>
            <rect x="66" y="10" width="68" height="124" rx="12" fill={INK} />
            <rect x="71" y="18" width="58" height="108" rx="7" fill="#F0FDF4" />
            <motion.g {...move({ y: [0, -6, 0] }, { duration: 2.4 })}>
              <path
                d="M52 40h72a8 8 0 0 1 8 8v26a8 8 0 0 1-8 8H66l-12 10V82a8 8 0 0 1-10-8V48a8 8 0 0 1 8-8z"
                fill="#16A34A"
              />
              <rect x="56" y="52" width="60" height="6" rx="3" fill="#FFFFFF" />
              <rect x="56" y="64" width="38" height="6" rx="3" fill="#FFFFFF" />
            </motion.g>
            <rect
              x="98"
              y="98"
              width="60"
              height="22"
              rx="8"
              fill="#FFFFFF"
              stroke={INK}
              strokeWidth="3"
            />
            <rect x="108" y="106" width="40" height="6" rx="3" fill="#6B7280" />
          </>
        )}
      </svg>
    </div>
  )
}
