/**
 * The shop the customer is in right now. Opening any shop — from listee.org or
 * by the shop's own link or QR, it makes no difference — sets it, and the app
 * then wears that shop: its logo in the header and Menu · Orders · Rewards ·
 * Explore more at the bottom. Orders, wallet, account and Explore more keep it
 * (so Menu leads back); the home feed, nearby, deals and search leave it.
 * Lives in sessionStorage and lapses after a few hours of no use.
 */
import { useSyncExternalStore } from 'react'
import { shopPreview } from './shopPreview'

export interface StoreScope {
  slug: string
  name: string
  logoUrl: string | null
  /** The table whose QR brought them here, so the Menu tab still knows it. */
  tableId?: string | null
  /** Last activity (ms) — the scope lapses STORE_TTL after it. */
  at: number
}

const KEY = 'listee.storeScope'
const STORE_TTL = 3 * 60 * 60 * 1000

const listeners = new Set<() => void>()
let cached: StoreScope | null | undefined

function read(): StoreScope | null {
  if (cached !== undefined) return cached
  if (shopPreview) return (cached = null)
  try {
    const raw = sessionStorage.getItem(KEY)
    const scope = raw ? (JSON.parse(raw) as StoreScope) : null
    cached = scope && Date.now() - scope.at < STORE_TTL ? scope : null
  } catch {
    cached = null
  }
  return cached
}

function write(scope: StoreScope | null) {
  cached = scope
  listeners.forEach((l) => l())
  // The preview shares this tab's storage with the owner's panel: leave it alone.
  if (shopPreview) return
  try {
    if (scope) sessionStorage.setItem(KEY, JSON.stringify(scope))
    else sessionStorage.removeItem(KEY)
  } catch {
    // Private mode: the scope just lasts for this page view.
  }
}

export const storeScope = {
  get: read,
  enter: (scope: Omit<StoreScope, 'at'>) => {
    const before = read()
    const tableId = scope.tableId ?? (before?.slug === scope.slug ? before.tableId : null)
    write({ ...scope, tableId, at: Date.now() })
  },
  /** Keep the visit alive while the customer is using it. */
  touch: () => {
    const current = read()
    if (current) write({ ...current, at: Date.now() })
  },
  leave: () => write(null),
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}

/** The shop the customer is in right now, or null outside any shop. */
export function useStoreScope(): StoreScope | null {
  return useSyncExternalStore(subscribe, read, () => null)
}

/** Pages that keep the current shop; any other customer page leaves it. */
export function keepsShop(pathname: string): boolean {
  return ['/b/', '/orders', '/cake-orders', '/bookings', '/wallet', '/profile', '/favorites', '/notifications', '/more'].some(
    (p) => pathname.startsWith(p),
  )
}
