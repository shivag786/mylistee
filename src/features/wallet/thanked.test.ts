import { beforeEach, describe, expect, it } from 'vitest'
import type { WonReward } from '@/features/businesses/publicTypes'
import { markThanked, notThanked } from './thanked'

const now = new Date('2026-12-26T12:00:00Z').getTime()
const used = (id: string, redeemedAt: string) => ({ id, redeemedAt }) as WonReward

describe('the thank you after an offer is claimed', () => {
  beforeEach(() => localStorage.clear())

  it('is said once, the latest first, and not for old ones', () => {
    const list = [
      used('a', '2026-12-26T10:00:00Z'),
      used('b', '2026-12-26T11:59:00Z'),
      used('old', '2026-12-24T10:00:00Z'),
    ]
    expect(notThanked(list, now).map((r) => r.id)).toEqual(['b', 'a'])
    markThanked(['b', 'a'])
    expect(notThanked(list, now)).toEqual([])
  })
})
