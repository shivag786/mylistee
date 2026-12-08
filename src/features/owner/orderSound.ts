import { useSyncExternalStore } from 'react'
import { storage } from '@/utils/storage'

/**
 * Shared "ring on new order" preference (Phase 7.5). One source of truth so the
 * Orders-page toggle and the app-wide order watcher agree. Persisted so the
 * choice survives reloads; defaults ON.
 */
const KEY = 'listee.orderSound'
const listeners = new Set<() => void>()
let enabled = storage.get(KEY) !== '0'

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

export function getOrderSound(): boolean {
  return enabled
}

export function setOrderSound(value: boolean): void {
  enabled = value
  storage.set(KEY, value ? '1' : '0')
  listeners.forEach((l) => l())
}

/** React binding for the sound preference. */
export function useOrderSound(): boolean {
  return useSyncExternalStore(subscribe, getOrderSound, getOrderSound)
}

/**
 * The POS's own sound: a short tick when a bill is saved on this screen, so
 * the cashier hears it went through. Separate from the customer-order ring,
 * set from the POS page; off by default.
 */
const POS_KEY = 'listee.posSound'
let posEnabled = storage.get(POS_KEY) === '1'

export function getPosSound(): boolean {
  return posEnabled
}

export function setPosSound(value: boolean): void {
  posEnabled = value
  storage.set(POS_KEY, value ? '1' : '0')
  listeners.forEach((l) => l())
}

export function usePosSound(): boolean {
  return useSyncExternalStore(subscribe, getPosSound, getPosSound)
}
