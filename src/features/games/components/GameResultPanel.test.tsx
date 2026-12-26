import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import { expect, it, vi } from 'vitest'
import { Dialog, DialogContent } from '@/components/ui/dialog'
import type { WonReward } from '@/features/businesses/publicTypes'
import type { ShopGame } from '../types'
import { GameResultPanel } from './GameResultPanel'

it('shows what a taken prize saves, its PIN and its clock', () => {
  const reward: WonReward = {
    id: 'r', code: '889547', title: 'Paneer burger', rewardValue: null, normalPrice: 165, payPrice: 99, type: 'game',
    status: 'active', wonAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 1_800_000).toISOString(),
    redeemedAt: null, business: { id: 'b', name: 'Cafe', slug: 'cafe', logoUrl: null },
  }
  const game: ShopGame = { game: 'burger', name: 'Burger Tower', level: 1, goal: 10, safe: [], prizes: 1, endsAt: '', won: true }
  const act = vi.fn()
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <Dialog open>
        <DialogContent>
          <GameResultPanel
            shop="Cafe" game={game} next={null} layers={10} signedIn result={{ won: true, coins: 0, prizes: [] }} failed={false}
            claimed={{ reward, coinsEarned: 0, whatsapp: false }} busy={false}
            onRetry={act} onAgain={act} onNext={act} onTake={act} onUnlock={act} onWallet={act}
          />
        </DialogContent>
      </Dialog>
    </QueryClientProvider>,
  )
  expect(screen.getByText('You save ₹66!')).toBeTruthy()
  expect(screen.getByText('₹66 off')).toBeTruthy()
  expect(screen.getByText('889547')).toBeTruthy()
  // A clock ticking inside the announced result must stay quiet.
  expect(screen.getByRole('timer').getAttribute('aria-live')).toBe('off')
  expect(screen.getByRole('timer').textContent).toMatch(/Ends in (30m 00s|29m \d\ds)/)
})

it('keeps what a guest won locked until the sign-in', () => {
  const game: ShopGame = { game: 'burger', name: 'Burger Tower', level: 1, goal: 10, safe: [], prizes: 1, endsAt: '', won: false }
  const act = vi.fn()
  const unlock = vi.fn()
  render(
    <Dialog open>
      <DialogContent>
        <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
          <GameResultPanel
            shop="Cafe" game={game} next={null} layers={10} signedIn={false}
            result={{ won: true, layers: 10, coins: 0, locked: true, prizes: [] }} failed={false} claimed={null} busy={false}
            onRetry={act} onAgain={act} onNext={act} onTake={act} onUnlock={unlock} onWallet={act}
          />
        </QueryClientProvider>
      </DialogContent>
    </Dialog>,
  )
  expect(screen.getByText('Your prize is inside')).toBeTruthy()
  expect(screen.queryByText(/₹/)).toBeNull()
  expect(screen.getByRole('button', { name: 'Play again' })).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Sign in to see your prize' }))
  expect(unlock).toHaveBeenCalledOnce()
})
