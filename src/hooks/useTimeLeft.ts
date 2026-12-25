import { useEffect, useRef, useState } from 'react'
import { LAST_HOUR, clockText, tickEvery } from '@/utils/timeLeft'

export interface TimeLeft {
  ms: number
  text: string
  /** The last hour. */
  hurry: boolean
  over: boolean
}

/** A running clock to `endsAt`; null when there is no end. `onOver` is told once, when it runs out on screen. */
export function useTimeLeft(endsAt: string | null | undefined, onOver?: () => void): TimeLeft | null {
  const end = endsAt ? new Date(endsAt).getTime() : NaN
  const [now, setNow] = useState(() => Date.now())
  const ms = end - now
  const over = ms <= 0
  const every = tickEvery(ms)
  const tell = useRef(onOver)
  useEffect(() => {
    tell.current = onOver
  })

  useEffect(() => {
    if (Number.isNaN(end) || over) return
    const id = window.setInterval(() => {
      const at = Date.now()
      setNow(at)
      if (at >= end) tell.current?.()
    }, every)
    return () => window.clearInterval(id)
  }, [end, over, every])

  return Number.isNaN(ms) ? null : { ms, text: clockText(ms), hurry: !over && ms < LAST_HOUR, over }
}
