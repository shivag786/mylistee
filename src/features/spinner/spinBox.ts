import type { SpinState } from '@/features/businesses/publicTypes'
import { storage } from '@/utils/storage'

/**
 * The locked box a guest won, kept on this device while they sign in (Google
 * may leave the page). Only its key is here; what is inside is on the server.
 */
const key = (slug: string) => `listee.spinBox.${slug}`
/** The server keeps an unopened box for an hour; let go of it a little sooner. */
const KEEP_MS = 55 * 60_000

function read(slug: string): { token: string; at: number } | null {
  try {
    const box = JSON.parse(storage.get(key(slug)) ?? 'null') as { token?: unknown; at?: unknown } | null
    const at = Number(box?.at)
    return box && typeof box.token === 'string' && Date.now() - at < KEEP_MS ? { token: box.token, at } : null
  } catch {
    return null
  }
}

export const spinBox = {
  save(slug: string, token: string): void {
    storage.set(key(slug), JSON.stringify({ token, at: Date.now() }))
  },
  get(slug: string): string | null {
    return read(slug)?.token ?? null
  },
  /** "9:20 pm": till when the box waiting here can be opened. */
  keptTill(slug: string): string | null {
    const box = read(slug)
    return box && new Date(box.at + KEEP_MS).toLocaleTimeString('en-IN', { hour: 'numeric', minute: '2-digit' })
  },
  clear(slug: string): void {
    storage.remove(key(slug))
  },
}

/** Where this visit began, read once before the app moves on to other pages. */
const LANDED = typeof window === 'undefined' ? '' : window.location.pathname
const FROM = typeof document === 'undefined' ? '' : document.referrer

/**
 * Came straight to this shop — a scanned QR opens the shop page first and from
 * no other website — and has not been shown the wheel here today.
 */
export function shouldOfferSpin(slug: string, tableId: string | null, today = new Date()): boolean {
  const scanned = Boolean(tableId) || (FROM === '' && LANDED.replace(/\/$/, '').endsWith(`/b/${slug}`))
  return scanned && storage.get(`listee.spinShown.${slug}`) !== today.toDateString()
}

export function markSpinOffered(slug: string, today = new Date()): void {
  storage.set(`listee.spinShown.${slug}`, today.toDateString())
}

/** "12 people opened a box today": the real count, or null when there is none to tell. */
export function openedText(opened: SpinState['opened']): string | null {
  return opened ? `${opened.people} ${opened.people === 1 ? 'person' : 'people'} opened a box ${opened.period === 'today' ? 'today' : 'this week'}` : null
}

/** "Use it by tonight" / "Use it by 28 Dec" for a prize's last moment. */
export function tillText(expiresAt: string | null, now = new Date()): string | null {
  if (!expiresAt) return null
  const end = new Date(expiresAt)
  if (Number.isNaN(end.getTime())) return null
  if (end.toDateString() === now.toDateString()) return 'Use it by tonight'
  return `Use it by ${end.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })}`
}
