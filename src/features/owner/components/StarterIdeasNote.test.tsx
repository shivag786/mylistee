import { render, screen } from '@testing-library/react'
import { MemoryRouter } from 'react-router-dom'
import { describe, expect, it } from 'vitest'
import { StarterIdeasNote } from './StarterIdeasNote'
import type { AdvisorKind, AdvisorStarter } from '@/features/owner/services/aiAdvisorService'

const base: AdvisorStarter = { active: true, orders: 0, ordersNeeded: 3, windowDays: 30, total: 5, left: 5 }
const show = (starter: Partial<AdvisorStarter>, kind: AdvisorKind = 'combo') =>
  render(
    <MemoryRouter>
      <StarterIdeasNote starter={{ ...base, ...starter }} kind={kind} />
    </MemoryRouter>,
  )

describe('StarterIdeasNote', () => {
  it('says how many ideas are left and how many bills unlock more', () => {
    show({ left: 2, orders: 1 })
    expect(screen.getByText(/2 left/)).toBeTruthy()
    expect(screen.getByText(/Make 2 more bills/)).toBeTruthy()
    expect(screen.getByText('1 of 3 bills')).toBeTruthy()
  })

  it('says the ideas are used up', () => {
    show({ left: 0, orders: 2 })
    expect(screen.getByText(/starter ideas are used\. Make 1 more bill on/)).toBeTruthy()
  })

  it('asks for mobile numbers on customer ideas', () => {
    show({ left: 0 }, 'growth')
    expect(screen.getByText(/mobile number/)).toBeTruthy()
  })

  it('disappears once the shop has sales', () => {
    const { container } = show({ active: false, orders: 3 })
    expect(container.innerHTML).toBe('')
  })
})
