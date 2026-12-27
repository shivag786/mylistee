import type { ReactNode } from 'react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { fireEvent, render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, it, vi } from 'vitest'
import type { PublicBusiness, SpinState, WonReward } from '@/features/businesses/publicTypes'
import type { GameKey, ShopGame } from '../types'
import { GameWindow } from './GameWindow'

const wallet = vi.hoisted(() => ({ rewards: [] as unknown[] }))
vi.mock('@/features/auth/hooks/useAuth', () => ({ useAuth: () => ({ isAuthenticated: true }) }))
vi.mock('@/features/wallet/hooks/useWallet', () => ({
  useWalletRewards: () => ({ data: wallet.rewards }),
}))
// jsdom has no canvas; the food is only paint.
vi.mock('./GameCharacter', () => ({ GameCharacter: ({ say }: { say: string }) => <i>{say}</i> }))

const inHours = (h: number) => new Date(Date.now() + h * 3_600_000 + 500).toISOString()
const shop = {
  slug: 'cafe',
  name: 'Cafe',
  openingTime: '08:00:00',
  closingTime: '22:30:00',
} as PublicBusiness
const spin = {
  available: true,
  requiresLogin: true,
  alreadySpunToday: false,
  endsAt: inHours(5),
} as SpinState
const game = (key: GameKey, name: string, more: Partial<ShopGame> = {}): ShopGame => ({
  game: key,
  name,
  level: 1,
  goal: 10,
  safe: [],
  prizes: 1,
  endsAt: inHours(5),
  won: false,
  ...more,
})
const burger = (more?: Partial<ShopGame>) => game('burger', 'Burger Tower', more)
const cake = (more?: Partial<ShopGame>) => game('cake', 'Birthday Cake', more)

function show(games: ShopGame[], wheel: SpinState = spin) {
  const onMenu = vi.fn()
  const Around = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>{children}</MemoryRouter>
    </QueryClientProvider>
  )
  render(
    <GameWindow
      business={shop}
      spin={wheel}
      games={games}
      festival={null}
      tableId={null}
      onMenu={onMenu}
    />,
    { wrapper: Around },
  )
  return onMenu
}
const title = () => screen.getByRole('heading', { level: 3 }).textContent
const tabs = () =>
  screen.queryByRole('group', { name: 'Choose a game' })?.querySelectorAll('button').length ?? 0
const tab = (name: string) => userEvent.click(screen.getByRole('button', { name }))

beforeEach(() => {
  localStorage.clear()
  wallet.rewards = []
})

it('opens with the wheel and shows the others by their tabs, each with the clock', async () => {
  show([burger(), cake()])
  expect([title(), tabs()]).toEqual(['Spin & Win', 3])
  expect(screen.getByRole('timer').textContent).toMatch(/^Ends in05h00m/)

  await tab('Burger Tower')
  expect(title()).toBe('Burger Tower')
  expect(screen.getByRole('button', { name: 'Burger Tower: Play' })).toBeTruthy()

  // Not open yet: its button leads to the one to win first.
  await tab('Birthday Cake, sleeping')
  expect(screen.getByText('Win Burger Tower to wake it')).toBeTruthy()
  await userEvent.click(screen.getByRole('button', { name: 'Birthday Cake: Play Burger first' }))
  expect(title()).toBe('Burger Tower')
})

it('turns to the next game by a pull, without playing', () => {
  show([burger(), cake()])
  const art = document.querySelector('button[tabindex="-1"]')!
  fireEvent.pointerDown(art, { clientX: 300, clientY: 400 })
  fireEvent.pointerUp(art, { clientX: 120, clientY: 410 })
  fireEvent.click(art)
  expect(title()).toBe('Burger Tower')
  expect(screen.queryByRole('dialog')).toBeNull()
})

it('has no tab for what is off, and no tabs for one game', () => {
  show([burger()], { ...spin, available: false })
  expect([title(), tabs()]).toEqual(['Burger Tower', 0])
})

it('counts to the opening while the shop is shut', async () => {
  const at = inHours(19)
  const onMenu = show([burger({ nextAt: at, endsAt: null })], {
    ...spin,
    available: false,
    opensAt: at,
  })
  expect(screen.getByRole('timer').textContent).toMatch(/^Opens in19h/)
  await userEvent.click(screen.getByRole('button', { name: 'Spin & Win: See the menu' }))
  expect(onMenu).toHaveBeenCalledOnce()
})

it('shows each game its own prize with the time to use it', async () => {
  const won = (id: string, name: string, more: Partial<WonReward>): Partial<WonReward> => ({
    id,
    title: name,
    rewardValue: null,
    wonAt: inHours(-1),
    expiresAt: inHours(23),
    business: { id: null, name: null, slug: 'cafe', logoUrl: null },
    ...more,
  })
  wallet.rewards = [
    won('1', 'Free tea', { source: 'spin' }),
    won('2', 'Free momo', { source: 'game', game: 'burger' }),
    won('3', 'Free cake', {
      source: 'spin',
      business: { id: null, name: null, slug: 'other', logoUrl: null },
    }),
  ]
  show([burger({ won: true, doneToday: true }), cake()], { ...spin, alreadySpunToday: true })
  expect(screen.getByText('Free tea')).toBeTruthy()
  expect(screen.getByRole('timer').textContent).toMatch(/^Use it in 23h/)
  expect(screen.getByRole('button', { name: 'Spin & Win: See my prize' })).toBeTruthy()

  await tab('Burger Tower, won')
  expect(screen.getByText('Free momo')).toBeTruthy()
  expect(screen.getByRole('button', { name: 'Burger Tower: Play again' })).toBeTruthy()
})
