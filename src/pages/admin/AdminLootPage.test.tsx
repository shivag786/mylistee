import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, expect, test, vi } from 'vitest'
import type { LootAdmin, LootSwitch } from '@/features/admin/loot'
import { AdminLootPage } from './AdminLootPage'

const server = vi.hoisted(() => ({ page: null as unknown, get: vi.fn(), put: vi.fn() }))
vi.mock('@/services/apiClient', () => ({ apiClient: { get: server.get, put: server.put } }))

const page = (on: boolean[]): LootAdmin => ({
  language: 'hi',
  shops: [
    { id: 'a', name: 'Chai Point', city: 'Indore', active: true, on: on[0], plays: 12 },
    { id: 'b', name: 'Momo Hut', city: 'Bhopal', active: false, on: on[1], plays: 0 },
  ],
})

beforeEach(() => {
  server.page = page([false, false])
  server.get.mockReset().mockImplementation(async () => server.page)
  server.put.mockReset().mockImplementation(async (_url: string, body: LootSwitch) =>
    page('all' in body ? [body.on, body.on] : [body.shops.includes('a') && body.on, body.shops.includes('b') && body.on]),
  )
})

const open = () =>
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter>
        <AdminLootPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )

test('one shop is turned on from its row', async () => {
  open()
  expect(await screen.findByText('On in 0 of 2 shops')).toBeTruthy()
  // The table and the phone cards both have it; either one saves.
  await userEvent.click(screen.getAllByRole('switch', { name: 'Listee Loot at Chai Point' })[0])
  expect(server.put).toHaveBeenCalledWith('admin/loot/shops', { on: true, shops: ['a'] })
  expect(await screen.findByText('On in 1 of 2 shops')).toBeTruthy()
})

test('all shops change only after the question is answered', async () => {
  open()
  await userEvent.click(await screen.findByRole('button', { name: 'Turn on all' }))
  const ask = await screen.findByRole('dialog')
  expect(within(ask).getByText('Turn on in all 2 shops?')).toBeTruthy()
  expect(server.put).not.toHaveBeenCalled()
  await userEvent.click(within(ask).getByRole('button', { name: 'Turn on all' }))
  expect(server.put).toHaveBeenCalledWith('admin/loot/shops', { on: true, all: true })
  await waitFor(() => expect(screen.getByText('On in 2 of 2 shops')).toBeTruthy())
})

test('the search finds a shop by its city', async () => {
  open()
  await userEvent.type(await screen.findByRole('searchbox', { name: 'Search shop' }), 'bhopal')
  expect(screen.getAllByText('Momo Hut').length).toBeGreaterThan(0)
  expect(screen.queryByText('Chai Point')).toBeNull()
})
