import { useEffect, useRef } from 'react'
import { isIos } from '@/features/pwa/appLinks'

/** How hard the phone must move between two readings (m/s²), and how often one shake counts. */
const HARD = 14
const GAP_MS = 700

/** iPhones ask permission with a pop-up first: there the box is tapped instead. */
export const canFeelShake =
  typeof window !== 'undefined' &&
  typeof DeviceMotionEvent !== 'undefined' &&
  navigator.maxTouchPoints > 0 &&
  !isIos()

/** Runs `onShake` when the phone is shaken, while `active`. */
export function useShake(onShake: () => void, active: boolean): void {
  const run = useRef(onShake)
  useEffect(() => {
    run.current = onShake
  })

  useEffect(() => {
    if (!active || !canFeelShake) return
    let last: [number, number, number] | null = null
    let at = 0
    const feel = (e: DeviceMotionEvent) => {
      const a = e.accelerationIncludingGravity
      if (!a || a.x === null || a.y === null || a.z === null) return
      const now: [number, number, number] = [a.x, a.y, a.z]
      const moved = last ? Math.hypot(now[0] - last[0], now[1] - last[1], now[2] - last[2]) : 0
      last = now
      if (moved < HARD || Date.now() - at < GAP_MS) return
      at = Date.now()
      run.current()
    }
    window.addEventListener('devicemotion', feel)
    return () => window.removeEventListener('devicemotion', feel)
  }, [active])
}
