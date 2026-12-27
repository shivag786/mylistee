/** The days on the admin's "Spins & games" page: today first, and every number asks for the chosen days. */
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { apiClient } from '@/services/apiClient'
import { AdminPlaysPage } from './AdminPlaysPage'

vi.mock('@/services/apiClient', () => ({ apiClient: { get: vi.fn() } }))

const get = vi.mocked(apiClient.get)

function open(url: string) {
  render(
    <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
      <MemoryRouter initialEntries={[url]}>
        <AdminPlaysPage />
      </MemoryRouter>
    </QueryClientProvider>,
  )
}

describe('AdminPlaysPage', () => {
  beforeEach(() => {
    get.mockReset()
    get.mockImplementation((path: string) =>
      Promise.resolve(
        path === 'admin/plays'
          ? {
              totals: { shops: 1, shopsOn: 1, plays: 7, playsToday: 7, won: 3, taken: 2 },
              shops: [{ id: 's1', name: 'Chai Point', city: 'Indore', on: true, plays: 7, won: 3, taken: 2 }],
            }
          : {
              shop: { id: 's1', name: 'Chai Point', city: 'Indore' },
              games: [],
              counts: { all: 0, waiting: 0, taken: 0 },
              winners: [],
              page: { current: 1, last: 1, total: 0 },
            },
      ),
    )
  })

  it('starts with today', async () => {
    open('/admin/plays')
    expect(await screen.findByText('Indore · 7 played · 3 won · 2 taken')).toBeTruthy()
    expect(screen.getByLabelText('Days to show').textContent).toBe('Today')
    expect(get).toHaveBeenCalledWith('admin/plays', { query: { period: 'today' } })
  })

  it('asks for the chosen days for the totals and for the shop', async () => {
    open('/admin/plays?shop=s1&period=yesterday')
    expect(await screen.findByText('Nobody in these days')).toBeTruthy()
    expect(screen.getByLabelText('Days to show').textContent).toBe('Yesterday')
    await waitFor(() => expect(get).toHaveBeenCalledWith('admin/plays', { query: { period: 'yesterday' } }))
    expect(get).toHaveBeenCalledWith('admin/plays/s1', { query: { period: 'yesterday', result: 'all', page: 1 } })
  })

  it('falls back to today when the address has other days', async () => {
    open('/admin/plays?period=year')
    await screen.findByText('Chai Point')
    expect(get).toHaveBeenCalledWith('admin/plays', { query: { period: 'today' } })
  })
})
