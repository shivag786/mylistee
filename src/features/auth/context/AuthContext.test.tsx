/**
 * Refreshing while the server is briefly down (the live database restarting)
 * used to sign people out: any failure of auth/me cleared the token. Only a
 * 401/403 may end the session now; anything else keeps it and retries.
 */
import { render, screen, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { ApiError } from '@/types/api'
import { apiConfig } from '@/config/api.config'
import { useAuth } from '../hooks/useAuth'
import type { AuthUser } from '../types'
import { AuthProvider } from './AuthContext'

const { fetchMe } = vi.hoisted(() => ({ fetchMe: vi.fn() }))

vi.mock('../services/authService', () => ({
  authService: {
    completeRedirectSignIn: vi.fn(async () => null),
    fetchMe,
  },
}))

const owner: AuthUser = {
  id: 'u-1',
  name: 'Owner',
  email: 'owner@example.com',
  photoUrl: null,
  phone: null,
  role: 'business_owner' as AuthUser['role'],
  status: 'active',
}

function Probe() {
  const { status, user, reconnecting } = useAuth()
  return (
    <p>
      {status}|{user?.name ?? '-'}|{reconnecting ? 'reconnecting' : 'steady'}
    </p>
  )
}

function renderAuth() {
  return render(
    <QueryClientProvider client={new QueryClient()}>
      <AuthProvider>
        <Probe />
      </AuthProvider>
    </QueryClientProvider>,
  )
}

const busy = () => new ApiError('Listee is busy for a moment.', 503)

describe('AuthProvider restoring a session', () => {
  beforeEach(() => {
    localStorage.clear()
    fetchMe.mockReset()
    localStorage.setItem(apiConfig.tokenStorageKey, 'token-123')
  })

  afterEach(() => localStorage.clear())

  it('keeps the person signed in when the server is briefly down', async () => {
    localStorage.setItem('listee.auth.user', JSON.stringify(owner))
    fetchMe.mockRejectedValueOnce(busy()).mockResolvedValueOnce({ ...owner, name: 'Owner (fresh)' })

    renderAuth()

    // Opens at once with the last known profile, token untouched.
    await screen.findByText('authenticated|Owner|reconnecting')
    expect(localStorage.getItem(apiConfig.tokenStorageKey)).toBe('token-123')

    // The retry a second later goes through and refreshes the profile.
    await waitFor(() => screen.getByText('authenticated|Owner (fresh)|steady'), { timeout: 3000 })
    expect(fetchMe).toHaveBeenCalledTimes(2)
  })

  it('waits instead of signing out when there is no saved profile yet', async () => {
    fetchMe.mockRejectedValueOnce(new ApiError('Request timed out', 0)).mockResolvedValueOnce(owner)

    renderAuth()

    await screen.findByText('initializing|-|reconnecting')
    expect(localStorage.getItem(apiConfig.tokenStorageKey)).toBe('token-123')
    await waitFor(() => screen.getByText('authenticated|Owner|steady'), {
      timeout: 3000,
    })
    expect(JSON.parse(localStorage.getItem('listee.auth.user') ?? '{}').id).toBe('u-1')
  })

  it('signs out only when the server says the token is no good', async () => {
    localStorage.setItem('listee.auth.user', JSON.stringify(owner))
    fetchMe.mockRejectedValueOnce(new ApiError('Please sign in to continue.', 401))

    renderAuth()

    await screen.findByText('unauthenticated|-|steady')
    expect(localStorage.getItem(apiConfig.tokenStorageKey)).toBeNull()
    expect(localStorage.getItem('listee.auth.user')).toBeNull()
    expect(fetchMe).toHaveBeenCalledTimes(1)
  })
})
