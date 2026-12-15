/** Small helpers for order timers (shop and customer side). */
import { useEffect, useState } from 'react'

/** Re-render every [ms] while [on]. */
export function useNow(on: boolean, ms = 1000): number {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    if (!on) return
    const id = window.setInterval(() => setNow(Date.now()), ms)
    return () => window.clearInterval(id)
  }, [on, ms])
  return now
}

/** "08:42" for time left, "+02:10" once it is over. */
export function mmss(ms: number): string {
  const late = ms < 0
  const total = Math.floor(Math.abs(ms) / 1000)
  const m = Math.floor(total / 60)
  const sec = total % 60
  return `${late ? '+' : ''}${String(m).padStart(2, '0')}:${String(sec).padStart(2, '0')}`
}
