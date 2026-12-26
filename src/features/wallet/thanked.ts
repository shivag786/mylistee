import type { WonReward } from '@/features/businesses/publicTypes'

/** Prizes this phone has already said thank you for. */
const KEY = 'listee.rewards.thanked'
const KEEP = 50
/** Later than this it is old news. */
const NEWS_FOR_MS = 24 * 3_600_000

function read(): string[] {
  try {
    const saved: unknown = JSON.parse(localStorage.getItem(KEY) ?? '[]')
    return Array.isArray(saved) ? saved.filter((id): id is string => typeof id === 'string') : []
  } catch {
    return []
  }
}

/** Used not long ago, and no thank you yet; the latest first. */
export function notThanked(used: WonReward[], now = Date.now()): WonReward[] {
  const told = new Set(read())
  const at = (r: WonReward) => new Date(r.redeemedAt ?? 0).getTime()
  return used.filter((r) => !told.has(r.id) && now - at(r) < NEWS_FOR_MS).sort((a, b) => at(b) - at(a))
}

export function markThanked(ids: string[]): void {
  try {
    localStorage.setItem(KEY, JSON.stringify([...ids, ...read()].slice(0, KEEP)))
  } catch {
    // Private mode: it may be said again another time.
  }
}
