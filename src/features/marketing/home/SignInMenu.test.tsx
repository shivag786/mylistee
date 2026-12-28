import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { MemoryRouter, Route, Routes, useLocation } from 'react-router-dom'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { LoginSwitch } from '@/features/auth/components/LoginSwitch'
import { SignInMenu } from './SignInMenu'

const mobile = vi.hoisted(() => ({ value: false }))
vi.mock('@/hooks/useIsMobile', () => ({ useIsMobile: () => mobile.value }))

function Where() {
  const { pathname, state } = useLocation()
  return <p>{`at ${pathname} ${JSON.stringify(state)}`}</p>
}

describe('Sign in on the home page', () => {
  beforeEach(() => {
    mobile.value = false
  })

  it.each([
    ['phone', true, 'Shop owner', '/business/login'],
    ['phone', true, 'Customer', '/login'],
    ['computer', false, 'Shop owner', '/business/login'],
    ['computer', false, 'Shop staff', '/business/staff-login'],
    ['computer', false, 'Register free', '/get-started'],
  ])('asks who it is, on a %s (%s): %s', async (_device, isMobile, name, path) => {
    mobile.value = isMobile
    render(
      <MemoryRouter>
        <Routes>
          <Route path="/" element={<SignInMenu />} />
          <Route path="*" element={<Where />} />
        </Routes>
      </MemoryRouter>,
    )
    await userEvent.click(screen.getByRole('button', { name: 'Sign in' }))
    expect(screen.getByRole('dialog', { name: 'Who is signing in?' })).toBeTruthy()
    await userEvent.click(screen.getByRole('link', { name: new RegExp(name) }))
    expect(screen.getByText(`at ${path} null`)).toBeTruthy()
  })
})

it('switches sign-in page: a shop is not sent to a customer page, a customer still lands where they were going', async () => {
  const router = (active: 'shop' | 'customer') => (
    <>
      <LoginSwitch active={active} />
      <Where />
    </>
  )
  render(
    <MemoryRouter initialEntries={[{ pathname: '/login', state: { from: { pathname: '/cart' } } }]}>
      <Routes>
        <Route path="/login" element={router('customer')} />
        <Route path="/business/login" element={router('shop')} />
      </Routes>
    </MemoryRouter>,
  )
  expect(screen.getByRole('link', { name: 'Customer' }).getAttribute('aria-current')).toBe('page')
  await userEvent.click(screen.getByRole('link', { name: 'Shop' }))
  expect(screen.getByText('at /business/login {"customer":{"from":{"pathname":"/cart"}}}')).toBeTruthy()
  await userEvent.click(screen.getByRole('link', { name: 'Customer' }))
  expect(screen.getByText('at /login {"from":{"pathname":"/cart"}}')).toBeTruthy()
})
