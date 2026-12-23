import { useSyncExternalStore } from 'react'
import { storage } from '@/utils/storage'

/** Pages the owner keeps in the daily menu. A choice of this device, like Show / Hide menu. */
const KEY = 'listee.menuStars'
const NONE: string[] = []
const listeners = new Set<() => void>()
let cached: string[] | undefined

function read(): string[] {
  if (cached) return cached
  try {
    const saved: unknown = JSON.parse(storage.get(KEY) ?? '[]')
    cached = Array.isArray(saved) ? saved.filter((s): s is string => typeof s === 'string') : NONE
  } catch {
    cached = NONE
  }
  return cached
}

export function toggleMenuStar(to: string): void {
  const now = read()
  cached = now.includes(to) ? now.filter((s) => s !== to) : [...now, to]
  storage.set(KEY, JSON.stringify(cached))
  listeners.forEach((l) => l())
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useMenuStars(): string[] {
  return useSyncExternalStore(subscribe, read, () => NONE)
}
