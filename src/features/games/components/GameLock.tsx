import { useEffect } from 'react'
import { motion, useAnimate, useReducedMotion } from 'framer-motion'
import { cn } from '@/utils/cn'

/** The lock of a game without a prize. Each new `shake` rattles it. */
export function GameLock({ shake = 0, className }: { shake?: number; className?: string }) {
  const reduce = useReducedMotion()
  const [scope, animate] = useAnimate<SVGSVGElement>()
  useEffect(() => {
    if (shake && !reduce && scope.current)
      void animate(scope.current, { rotate: [0, -16, 13, -9, 5, 0] }, { duration: 0.55 })
  }, [shake, reduce, scope, animate])

  return (
    <motion.svg
      ref={scope}
      viewBox="0 0 60 72"
      aria-hidden
      className={cn('block origin-top', className)}
    >
      <path d="M16 34V21a14 14 0 0 1 28 0v13" fill="none" stroke="#dfe5ee" strokeWidth="8" />
      <rect x="6" y="30" width="48" height="38" rx="10" className="fill-front-gold" />
      <rect x="6" y="56" width="48" height="12" rx="6" fill="#e09a12" />
      <circle cx="30" cy="45" r="6" className="fill-front-deep" />
      <path d="M27 46h6l2 12H25z" className="fill-front-deep" />
    </motion.svg>
  )
}
