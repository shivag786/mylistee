import { beforeEach, describe, expect, it } from 'vitest'
import { gameStore, openGames } from './gameStore'
import type { GameKey, ShopGame } from './types'

const game = (g: GameKey, won = false): ShopGame => ({
  game: g,
  name: g,
  level: 1,
  goal: 10,
  safe: [],
  prizes: 2,
  endsAt: '',
  won,
})

describe('food tower on this device', () => {
  beforeEach(() => localStorage.clear())

  it('opens the next game after a win, here or on another phone', () => {
    const all = [game('burger'), game('icecream'), game('cake')]
    expect([...openGames(all, [])]).toEqual(['burger'])
    expect([...openGames(all, ['burger'])]).toEqual(['burger', 'icecream'])
    expect([
      ...openGames([game('burger', true), game('icecream', true), game('cake')], []),
    ]).toEqual(['burger', 'icecream', 'cake'])
    // The shop runs only a later game: it is open.
    expect([...openGames([game('cake')], [])]).toEqual(['cake'])
  })

  it('keeps a win for its sign-in, not longer than the server does', () => {
    gameStore.wait('cafe', 'burger', 'abc')
    expect(gameStore.waiting('cafe')).toEqual({ game: 'burger', token: 'abc' })
    expect(gameStore.waiting('other')).toBeNull()
    expect(gameStore.waiting('cafe', Date.now() + 56 * 60_000)).toBeNull()
    gameStore.clear('cafe')
    expect(gameStore.waiting('cafe')).toBeNull()
  })

  it('remembers each won game once', () => {
    gameStore.setDone('cafe', 'burger')
    gameStore.setDone('cafe', 'burger')
    expect(gameStore.done('cafe')).toEqual(['burger'])
  })
})
