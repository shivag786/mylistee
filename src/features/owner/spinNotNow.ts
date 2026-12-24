import { storage } from '@/utils/storage'
import { dayFromToday } from './components/grow/growTime'

/** Spin ideas the owner put away with "Not now": hidden on this device till the day ends. */
const KEY = 'listee.spinNotNow'

export function notNowTitles(): string[] {
  try {
    const saved = JSON.parse(storage.get(KEY) ?? 'null') as { day?: string; titles?: unknown } | null
    return saved?.day === dayFromToday(0) && Array.isArray(saved.titles) ? saved.titles.filter((t): t is string => typeof t === 'string') : []
  } catch {
    return []
  }
}

export function addNotNow(title: string): string[] {
  const titles = [...notNowTitles(), title]
  storage.set(KEY, JSON.stringify({ day: dayFromToday(0), titles }))
  return titles
}
