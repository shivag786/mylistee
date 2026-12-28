import { fireEvent, render, screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'
import { lastDigits, orderPhone, telHref } from '../orderStage'
import { CustomerPhone } from './CustomerPhone'

describe('CustomerPhone', () => {
  it('opens and hides the number with the eye, and always offers a call', () => {
    render(<CustomerPhone half={lastDigits('9876543210')} whole="9876543210" name="Asha" />)

    expect(screen.queryByText('9876543210')).toBeNull()
    expect(screen.getByRole('link', { name: 'Call Asha' }).getAttribute('href')).toBe('tel:+919876543210')

    fireEvent.click(screen.getByRole('button', { name: 'Show the full number' }))
    expect(screen.getByText('9876543210')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Hide the number' }))
    expect(screen.getByText('••3210')).toBeTruthy()
  })

  it('shows the whole number without an eye when nothing is hidden', () => {
    render(<CustomerPhone whole="9876543210" />)
    expect(screen.getByText('9876543210')).toBeTruthy()
    expect(screen.queryByRole('button')).toBeNull()
  })

  it('shows nothing without a number', () => {
    const { container } = render(<CustomerPhone />)
    expect(container.childElementCount).toBe(0)
  })
})

describe('order numbers', () => {
  it('takes the order number, else the delivery one', () => {
    expect(orderPhone({ customerPhone: '9000000001', deliveryPhone: null })).toBe('9000000001')
    expect(orderPhone({ deliveryPhone: '9000000002' })).toBe('9000000002')
    expect(orderPhone({ customerPhone: null, deliveryPhone: null })).toBeNull()
  })

  it('keeps the country code of a number from abroad', () => {
    expect(telHref('+971501234567')).toBe('tel:+971501234567')
  })
})
