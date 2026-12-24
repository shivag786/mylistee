import { useSyncExternalStore } from 'react'
import { note } from '@/utils/beep'
import { storage } from '@/utils/storage'

/** Sound and vibration while the wheel turns. Both on until the customer turns them off. */
type Kind = 'sound' | 'buzz'
const KEYS: Record<Kind, string> = { sound: 'listee.spinSound', buzz: 'listee.spinBuzz' }
const on: Record<Kind, boolean> = { sound: storage.get(KEYS.sound) !== '0', buzz: storage.get(KEYS.buzz) !== '0' }
const listeners = new Set<() => void>()

/** iPhones and laptops cannot vibrate a web page: no button for it there. */
export const canBuzz = typeof navigator !== 'undefined' && 'vibrate' in navigator && navigator.maxTouchPoints > 0

export function toggleSpinFeedback(kind: Kind): void {
  on[kind] = !on[kind]
  storage.set(KEYS[kind], on[kind] ? '1' : '0')
  listeners.forEach((l) => l())
}

export function useSpinFeedback(kind: Kind): boolean {
  return useSyncExternalStore(
    (l) => {
      listeners.add(l)
      return () => listeners.delete(l)
    },
    () => on[kind],
    () => true,
  )
}

function buzz(pattern: number | number[]) {
  if (on.buzz && canBuzz) navigator.vibrate(pattern)
}

/** A slice passed the pointer. */
export function spinTick(): void {
  if (on.sound) note(1900, 0, 0.035, 0.12, 700)
  buzz(8)
}

/** The key turns, the lock springs open. */
export function spinUnlock(): void {
  if (on.sound) [320, 480].forEach((freq, i) => note(freq, i * 0.07, 0.06, 0.18, freq * 0.6))
  buzz([25, 40, 25])
}

/** The wheel stopped on a prize: a short rising tune. */
export function spinWin(): void {
  if (on.sound) [523, 659, 784, 1047].forEach((freq, i) => note(freq, i * 0.09, 0.22, 0.16))
  buzz([40, 60, 40, 60, 120])
}
