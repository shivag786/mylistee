import { useState } from 'react'
import { motion, useReducedMotion } from 'framer-motion'
import { GameFace } from './GameFace'
import { GameLock } from './GameLock'

/** No game has a prize: the shutter is down. Short, so the menu comes up sooner. */
export function GameShutter() {
  const reduce = useReducedMotion()
  const [shake, setShake] = useState(0)
  return (
    <button
      type="button"
      onClick={() => setShake((n) => n + 1)}
      aria-label="The game zone is locked. Opening soon."
      className="relative mx-auto mb-5 mt-4 block h-48 w-[calc(100%-28px)] max-w-150 overflow-hidden rounded-b-lg rounded-t-2xl bg-front-night outline-none ring-6 ring-black/25 focus-visible:ring-white md:mt-5 md:h-56"
    >
      <motion.span
        initial={reduce ? false : { y: '-100%' }}
        animate={{ y: 0 }}
        transition={{ type: 'spring', stiffness: 190, damping: 18, delay: 0.3 }}
        className="front-slats absolute inset-x-0 bottom-11 top-0"
      />
      <span className="absolute inset-x-0 bottom-0 flex h-10.5 items-center justify-around px-[6%]">
        {[0, 1, 2].map((i) => (
          <GameFace key={i} mouth={false} className="w-15" />
        ))}
      </span>
      <motion.span
        initial={reduce ? false : { scale: 0, x: '-50%' }}
        animate={{ scale: 1, x: '-50%' }}
        transition={{ type: 'spring', stiffness: 320, damping: 18, delay: 0.7 }}
        className="absolute left-1/2 top-4 flex items-center gap-3 whitespace-nowrap rounded-2xl bg-front-cream py-3 pl-3.5 pr-5 text-left text-front-deep shadow-[0_5px_0_rgba(30,10,20,.4)] md:top-8"
      >
        <GameLock shake={shake} className="h-15 w-12.5" />
        <span>
          <span className="block text-title font-extrabold leading-tight">Game zone</span>
          <span className="block text-body leading-tight">Opening soon</span>
        </span>
      </motion.span>
    </button>
  )
}
