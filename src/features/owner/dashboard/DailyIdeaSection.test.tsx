import { fireEvent, render, screen } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { MemoryRouter } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { DailyIdea } from '@/features/owner/types'
import { DailyIdeaSection } from './DailyIdeaSection'
import { lossLine } from './dailyIdeas'

const seen = vi.hoisted(() => vi.fn(() => Promise.resolve()))
vi.mock('@/features/owner/services/ownerService', () => ({ ownerService: { dailyIdeaSeen: seen } }))
vi.mock('@/hooks/useAppConfig', () => ({ useAppConfig: () => ({ data: undefined }) }))

const base: DailyIdea = {
  ideas: ['bill', 'qr'], showPopup: true, windowDays: 30, visits: 20, customerOrders: 2, lapsedCustomers: 0, orderingOpen: true,
}
const show = (d: Partial<DailyIdea> = {}) =>
  render(
    <QueryClientProvider client={new QueryClient()}>
      <MemoryRouter>
        <DailyIdeaSection data={{ ...base, ...d }} />
      </MemoryRouter>
    </QueryClientProvider>,
  )

describe('DailyIdeaSection', () => {
  beforeEach(() => seen.mockClear())

  it('opens the popup once, tells the server, and closes', () => {
    show()
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.getByText('18')).toBeTruthy()
    expect(seen).toHaveBeenCalledTimes(1)
    fireEvent.click(screen.getByText('Not now'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('closes by itself after the last idea', () => {
    show()
    fireEvent.click(screen.getByText('Show another idea (1 of 2)'))
    expect(screen.getByRole('dialog')).toBeTruthy()
    expect(screen.queryByText(/Show another idea/)).toBeNull()
    fireEvent.click(screen.getByText('Done, close'))
    expect(screen.queryByRole('dialog')).toBeNull()
  })

  it('shows only the card once the popup was seen', () => {
    show({ showPopup: false })
    expect(screen.queryByRole('dialog')).toBeNull()
    expect(seen).not.toHaveBeenCalled()
    fireEvent.click(screen.getByText('Next idea'))
    expect(screen.getByText('Put your QR on every table')).toBeTruthy()
  })

  it('shows nothing when every step is done', () => {
    expect(show({ ideas: [] }).container.innerHTML).toBe('')
  })
})

describe('lossLine', () => {
  it('uses only the numbers the shop really has', () => {
    expect(lossLine({ ...base, orderingOpen: false }).text).toContain('online ordering is off')
    expect(lossLine({ ...base, visits: 0, customerOrders: 0 }).big).toBeNull()
    expect(lossLine({ ...base, visits: 2, lapsedCustomers: 6 }).big).toBe('6')
  })
})
